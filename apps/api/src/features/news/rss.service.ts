import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import * as cheerio from 'cheerio';
import {
  GOOGLE_NEWS_SEARCH_BASE_URL,
  NEWS_SOURCE_MAP,
  type NewsContentMode,
  type NewsItem,
} from '@repo/shared';
import { assertSafePublicUrl } from '../../common/utils/url-guard';
import { withRetry } from '../../common/utils/retry';
import { mapWithConcurrency } from '../../common/utils/concurrency';

const RSS_TIMEOUT_MS = 10_000;
const RSS_MAX_BYTES = 1_000_000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_ITEMS_PER_SOURCE = 3;
const MAX_ITEMS_PER_KEYWORD = 3;
const MAX_NEWS_ITEMS_TOTAL = 15;
const FETCH_CONCURRENCY = 4;

interface FeedCacheEntry {
  fetchedAt: number;
  items: NewsItem[];
}

function stripHtml(html: string): string {
  if (!html) return '';
  const $ = cheerio.load(html);
  $('script, style, noscript').remove();
  return $.text().replace(/\s+/g, ' ').trim();
}

function canonicalizeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    for (const key of Array.from(u.searchParams.keys())) {
      if (key.toLowerCase().startsWith('utm_')) {
        u.searchParams.delete(key);
      }
    }
    u.hash = '';
    return u.toString().replace(/\/+$/, '');
  } catch {
    return rawUrl.trim();
  }
}

function normalizeHeadline(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

@Injectable()
export class RssService {
  private readonly logger = new Logger(RssService.name);
  private readonly cache = new Map<string, FeedCacheEntry>();

  constructor(
    @Optional() @Inject(CACHE_MANAGER) private readonly cacheManager?: Cache,
  ) {}

  async fetchForUser(
    sourceIds: string[],
    keywords: string[],
  ): Promise<NewsItem[]> {
    const validSources = sourceIds
      .map((id) => NEWS_SOURCE_MAP.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    const tasks: Array<() => Promise<NewsItem[]>> = [];

    for (const source of validSources) {
      tasks.push(() =>
        this.fetchCachedFeed({
          cacheKey: `src:${source.id}`,
          sourceId: source.id,
          sourceName: source.name,
          rssUrl: source.rssUrl,
          contentMode: source.contentMode,
          limit: MAX_ITEMS_PER_SOURCE,
        }),
      );
    }

    for (const rawKeyword of keywords) {
      const kw = rawKeyword.trim();
      if (!kw) continue;
      const searchUrl = `${GOOGLE_NEWS_SEARCH_BASE_URL}?q=${encodeURIComponent(kw)}&hl=en-NG&gl=NG&ceid=NG:en`;
      tasks.push(() =>
        this.fetchCachedFeed({
          cacheKey: `kw:${kw.toLowerCase()}`,
          sourceId: `keyword:${kw.toLowerCase()}`,
          sourceName: `Topic: ${kw}`,
          rssUrl: searchUrl,
          contentMode: 'headline_only',
          limit: MAX_ITEMS_PER_KEYWORD,
          keyword: kw,
        }),
      );
    }

    if (tasks.length === 0) return [];

    const batches = await mapWithConcurrency(
      tasks,
      FETCH_CONCURRENCY,
      async (run) => {
        try {
          return await run();
        } catch (err) {
          this.logger.warn(
            `RSS task failed: ${err instanceof Error ? err.message : String(err)}`,
          );
          return [];
        }
      },
    );

    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const merged: NewsItem[] = [];

    for (const batch of batches) {
      for (const item of batch) {
        if (merged.length >= MAX_NEWS_ITEMS_TOTAL) break;
        const urlKey = canonicalizeUrl(item.url);
        const titleKey = normalizeHeadline(item.title);
        if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) {
          continue;
        }
        seenUrls.add(urlKey);
        if (titleKey) seenTitles.add(titleKey);
        merged.push(item);
      }
      if (merged.length >= MAX_NEWS_ITEMS_TOTAL) break;
    }

    return merged;
  }

  private async fetchCachedFeed(params: {
    cacheKey: string;
    sourceId: string;
    sourceName: string;
    rssUrl: string;
    contentMode: NewsContentMode;
    limit: number;
    keyword?: string;
  }): Promise<NewsItem[]> {
    const now = Date.now();
    if (this.cacheManager) {
      const cachedItems = await this.cacheManager.get<NewsItem[]>(
        params.cacheKey,
      );
      if (cachedItems) {
        return cachedItems.slice(0, params.limit);
      }
    } else {
      const cached = this.cache.get(params.cacheKey);
      if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
        return cached.items.slice(0, params.limit);
      }
    }

    await assertSafePublicUrl(params.rssUrl);

    const xml = await withRetry(async () => {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(
        () => controller.abort(),
        RSS_TIMEOUT_MS,
      );
      try {
        const res = await fetch(params.rssUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'UpdaterDigestBot/1.0 (+https://github.com/Ade-yem/digest)',
            Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
          },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const text = await res.text();
        return text.length > RSS_MAX_BYTES ? text.slice(0, RSS_MAX_BYTES) : text;
      } finally {
        clearTimeout(timeoutHandle);
      }
    });

    const items = this.parseRssXml(xml, params);
    if (this.cacheManager) {
      await this.cacheManager.set(params.cacheKey, items, CACHE_TTL_MS);
    } else {
      this.cache.set(params.cacheKey, { fetchedAt: now, items });
    }
    return items.slice(0, params.limit);
  }

  private parseRssXml(
    xml: string,
    params: {
      sourceId: string;
      sourceName: string;
      contentMode: NewsContentMode;
      keyword?: string;
    },
  ): NewsItem[] {
    const $ = cheerio.load(xml, { xml: true });
    const cutoff = Date.now() - WINDOW_MS;
    const parsed: NewsItem[] = [];

    $('item').each((_idx, el) => {
      const node = $(el);
      const title = stripHtml(node.find('title').first().text());
      const url = node.find('link').first().text().trim();
      if (!title || !url) return;

      const pubDateRaw = node.find('pubDate').first().text().trim();
      let publishedAt: string | null = null;
      if (pubDateRaw) {
        const ts = Date.parse(pubDateRaw);
        if (!Number.isNaN(ts)) {
          if (ts < cutoff) return;
          publishedAt = new Date(ts).toISOString();
        }
      }

      const rawDesc = node.find('description').first().text();
      const description = stripHtml(rawDesc).slice(0, 1200);

      const contentEncoded = node.find('content\\:encoded').first().text();
      const fullText =
        params.contentMode === 'full_rss' && contentEncoded
          ? stripHtml(contentEncoded).slice(0, 10_000)
          : undefined;

      parsed.push({
        sourceId: params.sourceId,
        sourceName: params.sourceName,
        url,
        title,
        description,
        fullText,
        publishedAt,
        contentMode: params.contentMode,
        keyword: params.keyword,
      });
    });

    return parsed;
  }
}
