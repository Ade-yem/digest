import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { DigestService } from './digest.service';
import { UserService } from '../users/users.service';
import {
  GmailService,
  ExtractedEmail,
  ExtractedLink,
} from '../google/gmail.service';
import { AgentService, EmailWithLinkSummaries } from '../agent/agent.service';
import { ScraperService } from '../agent/scraper.service';
import { SseService } from '../sse/sse.service';
import { PushService } from '../push/push.service';
import { RssService } from '../news/rss.service';
import { withRetry } from '../../common/utils/retry';
import { mapWithConcurrency } from '../../common/utils/concurrency';
import type { LinkSummary, NewsItem } from '@repo/shared';

const MAX_LINKS_PER_EMAIL = 4;
const MAX_LINKS_PER_DIGEST = 15;
const SCRAPE_CONCURRENCY = 3;
const MIN_RSS_DESC_FOR_SKIP_SCRAPE = 400;
const PROCESSING_TIMEOUT_MINS = 10;
const DIGEST_NEWS_CACHE_TTL_MS = 4 * 60 * 60 * 1000;

interface EmailLinkAllocation {
  email: ExtractedEmail;
  links: ExtractedLink[];
}

@Injectable()
export class DigestOrchestratorService {
  private readonly logger = new Logger(DigestOrchestratorService.name);

  constructor(
    private digestService: DigestService,
    private userService: UserService,
    private gmailService: GmailService,
    private agentService: AgentService,
    private scraperService: ScraperService,
    private sseService: SseService,
    private pushService: PushService,
    private rssService: RssService,
    @Optional() @Inject(CACHE_MANAGER) private readonly cacheManager?: Cache,
  ) {}

  async processCurrentHourWindow(): Promise<void> {
    const hour = new Date().getUTCHours();
    this.logger.log(`Processing digest hour window: UTC ${hour}`);

    try {
      const users = await this.userService.findUsersDueForDigest(hour);
      this.logger.log(`Found ${users.length} users due for digest`);

      await mapWithConcurrency(users, 5, async (user) => {
        try {
          await this.processUserDigest(user.id);
        } catch (error) {
          this.logger.error(
            `Error processing digest for user ${user.id}:`,
            error,
          );
        }
      });
    } catch (error) {
      this.logger.error('Error in processCurrentHourWindow:', error);
    }
  }

  async processUserDigest(
    userId: string,
    opts?: { force?: boolean },
  ): Promise<void> {
    const force = opts?.force ?? false;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    this.logger.log(`Starting digest processing for user ${userId}`);

    try {
      const existing = await this.digestService.findToday(userId);

      if (existing?.status === 'completed' && !force) {
        this.logger.log(
          `Digest already completed for user ${userId}, skipping`,
        );
        return;
      }

      if (existing?.status === 'processing') {
        const age = Date.now() - existing.updatedAt.getTime();
        if (age < PROCESSING_TIMEOUT_MINS * 60 * 1000) {
          this.logger.log(
            `Digest still processing for user ${userId}, skipping (age: ${Math.round(age / 1000)}s)`,
          );
          return;
        }
        this.logger.log(
          `Digest stale (${Math.round(age / 60000)}m), reprocessing for user ${userId}`,
        );
      }

      await this.digestService.upsertForUser(userId, today, {
        status: 'processing',
      });
      this.sseService.broadcast(userId, {
        type: 'digest.started',
        userId,
        timestamp: new Date().toISOString(),
      });

      const user = await this.userService.getUserById(userId);
      const newsSources = user?.newsSources ?? [];
      const interestKeywords = user?.interestKeywords ?? [];

      const [emailResult, newsResult] = await Promise.allSettled([
        withRetry(() => this.gmailService.fetchTodayEmailsForUser(userId)),
        this.rssService.fetchForUser(newsSources, interestKeywords),
      ]);

      const emails =
        emailResult.status === 'fulfilled' ? emailResult.value : [];
      const gmailFailed = emailResult.status === 'rejected';
      if (gmailFailed) {
        this.logger.warn(
          `Gmail fetch failed for user ${userId}: ${emailResult.reason}`,
        );
      }

      const newsItems: NewsItem[] =
        newsResult.status === 'fulfilled' ? newsResult.value : [];
      if (newsResult.status === 'rejected') {
        this.logger.warn(
          `News fetch failed for user ${userId}: ${newsResult.reason}`,
        );
      }

      if (emails.length === 0 && newsItems.length === 0) {
        if (gmailFailed) {
          throw emailResult.reason instanceof Error
            ? emailResult.reason
            : new Error(String(emailResult.reason));
        }

        this.logger.log(`No emails or news for user ${userId}`);
        await this.digestService.upsertForUser(userId, today, {
          status: 'no_emails',
          summaryMarkdown: 'No emails or news updates in the last 24 hours.',
        });
        this.sseService.broadcast(userId, {
          type: 'digest.no_emails',
          userId,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const linkSummaries: LinkSummary[] = [];
      const sections: string[] = [];

      // 1. Inbox section
      if (emails.length > 0) {
        this.logger.log(`Fetched ${emails.length} emails for user ${userId}`);
        const inboxMarkdown = await this.processEmailsSection(
          emails,
          linkSummaries,
        );
        if (inboxMarkdown) {
          sections.push(`## Inbox\n\n${inboxMarkdown}`);
        }
      } else if (gmailFailed) {
        sections.push(
          `## Inbox\n\n*Could not fetch Gmail updates during this run.*`,
        );
      }

      // 2. News & Topics section
      if (newsItems.length > 0) {
        this.logger.log(
          `Processing ${newsItems.length} news items for user ${userId}`,
        );
        const newsMarkdown = await this.processNewsSection(
          newsItems,
          linkSummaries,
        );
        if (newsMarkdown) {
          sections.push(`## News & Topics\n\n${newsMarkdown}`);
        }
      }

      const summary = sections.join('\n\n---\n\n');

      const digest = await this.digestService.upsertForUser(userId, today, {
        status: 'completed',
        summaryMarkdown: summary,
        linksProcessed: linkSummaries,
      });

      this.logger.log(`Digest completed for user ${userId}`);
      this.sseService.broadcast(userId, {
        type: 'digest.completed',
        userId,
        timestamp: new Date().toISOString(),
        digest,
      });

      try {
        await this.pushService.sendDigestReadyNotification(userId, digest);
      } catch (error) {
        this.logger.warn(
          `Failed to send push notification for user ${userId}:`,
          error,
        );
      }
    } catch (error) {
      this.logger.error(`Digest failed for user ${userId}:`, error);

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      try {
        await this.digestService.upsertForUser(userId, today, {
          status: 'failed',
          summaryMarkdown: `Digest generation failed: ${errorMessage}`,
        });
      } catch (persistError) {
        this.logger.error(
          `Failed to persist error status for user ${userId}:`,
          persistError,
        );
      }

      this.sseService.broadcast(userId, {
        type: 'digest.failed',
        userId,
        timestamp: new Date().toISOString(),
        error: errorMessage,
      });
    }
  }

  private async processEmailsSection(
    emails: ExtractedEmail[],
    linkSummaries: LinkSummary[],
  ): Promise<string> {
    const claimedUrls = new Set<string>();
    const allocations: EmailLinkAllocation[] = [];

    for (const email of emails) {
      const perEmailLinks: ExtractedLink[] = [];
      for (const link of email.urls) {
        if (perEmailLinks.length >= MAX_LINKS_PER_EMAIL) break;
        if (claimedUrls.size >= MAX_LINKS_PER_DIGEST) break;
        if (claimedUrls.has(link.url)) continue;
        claimedUrls.add(link.url);
        perEmailLinks.push(link);
      }
      allocations.push({ email, links: perEmailLinks });
    }

    const urlToAnchorText = new Map<string, string>();
    allocations.forEach((a) =>
      a.links.forEach((l) => urlToAnchorText.set(l.url, l.anchorText)),
    );

    const urls = Array.from(claimedUrls);
    const scrapeResults = await this.scraperService.scrapeBatch(
      urls,
      SCRAPE_CONCURRENCY,
    );
    const scrapedByUrl = new Map(scrapeResults.map((r) => [r.url, r]));
    const summaryByUrl = new Map<string, LinkSummary>();

    for (const url of urls) {
      const result = scrapedByUrl.get(url);
      if (!result?.page) {
        this.logger.warn(`Failed to scrape ${url}: ${result?.error}`);
        continue;
      }

      try {
        const anchorText = urlToAnchorText.get(url) ?? '';
        const summary = await withRetry(() =>
          this.agentService.summarizeLink(url, result.page!, anchorText),
        );
        linkSummaries.push(summary);
        summaryByUrl.set(url, summary);
      } catch (error) {
        this.logger.warn(`Failed to summarize link ${url}:`, error);
      }
    }

    const emailsWithSummaries: EmailWithLinkSummaries[] = allocations.map(
      (a) => ({
        from: a.email.from,
        subject: a.email.subject,
        body: a.email.body,
        linkSummaries: a.links
          .map((l) => summaryByUrl.get(l.url))
          .filter((s): s is LinkSummary => Boolean(s)),
      }),
    );

    return withRetry(() =>
      this.agentService.summarizeEmails(emailsWithSummaries),
    );
  }

  private async processNewsSection(
    newsItems: NewsItem[],
    linkSummaries: LinkSummary[],
  ): Promise<string> {
    const summarized: Array<{
      sourceName: string;
      title: string;
      url: string;
      summary: string;
    }> = [];

    for (const item of newsItems) {
      try {
        let contentText = item.fullText || item.description || item.title;

        if (
          item.contentMode === 'scrape' &&
          !item.fullText &&
          item.description.length < MIN_RSS_DESC_FOR_SKIP_SCRAPE
        ) {
          try {
            const scraped = await this.scraperService.scrapeUrl(item.url);
            if (scraped.text) contentText = scraped.text;
          } catch (scrapeErr) {
            this.logger.warn(
              `News scrape fallback for ${item.url}: ${scrapeErr instanceof Error ? scrapeErr.message : String(scrapeErr)}`,
            );
          }
        }

        const cacheKey = `digest:news:${item.url}`;
        let linkSummary = this.cacheManager
          ? await this.cacheManager.get<LinkSummary>(cacheKey)
          : undefined;

        if (!linkSummary) {
          linkSummary = await withRetry(() =>
            this.agentService.summarizeLink(
              item.url,
              {
                url: item.url,
                title: item.title,
                text: contentText,
                truncated: false,
              },
              item.title,
            ),
          );

          if (this.cacheManager) {
            await this.cacheManager.set(
              cacheKey,
              linkSummary,
              DIGEST_NEWS_CACHE_TTL_MS,
            );
          }
        }

        linkSummaries.push(linkSummary);
        summarized.push({
          sourceName: item.sourceName,
          title: linkSummary.title || item.title,
          url: item.url,
          summary: linkSummary.summary || item.description || item.title,
        });
      } catch (error) {
        this.logger.warn(
          `Failed to summarize news item ${item.url}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    if (summarized.length === 0) return '';
    return this.agentService.summarizeNewsItems(summarized);
  }
}
