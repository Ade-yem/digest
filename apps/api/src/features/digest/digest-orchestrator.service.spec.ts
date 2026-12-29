jest.mock('../../common/openai-client', () => ({ openai: {} }));

import { DigestOrchestratorService } from './digest-orchestrator.service';

describe('DigestOrchestratorService (Gmail + News)', () => {
  function createHarness(opts: {
    emails?: Array<{ id: string; subject: string; from: string; snippet: string; body: string; urls: Array<{ url: string; anchorText: string }> }>;
    newsItems?: Array<{ sourceId: string; sourceName: string; url: string; title: string; description: string; fullText?: string; publishedAt: string | null; contentMode: 'full_rss' | 'scrape' | 'headline_only'; keyword?: string }>;
    newsThrows?: boolean;
  }) {
    const digestService = {
      findToday: jest.fn().mockResolvedValue(null),
      upsertForUser: jest.fn().mockImplementation(async (_u, _d, patch) => ({
        id: 'digest-1',
        userId: 'user-1',
        digestDate: new Date(),
        summaryMarkdown: patch.summaryMarkdown ?? '',
        linksProcessed: patch.linksProcessed ?? [],
        status: patch.status,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    };
    const userService = {
      getUserById: jest.fn().mockResolvedValue({
        id: 'user-1',
        newsSources: ['vanguard'],
        interestKeywords: ['AI'],
      }),
    };
    const gmailService = {
      fetchTodayEmailsForUser: jest.fn().mockResolvedValue(opts.emails ?? []),
    };
    const rssService = {
      fetchForUser: opts.newsThrows
        ? jest.fn().mockRejectedValue(new Error('RSS down'))
        : jest.fn().mockResolvedValue(opts.newsItems ?? []),
    };
    const agentService = {
      summarizeLink: jest.fn().mockImplementation(async (url, _page, anchorText) => ({
        url,
        anchorText,
        title: anchorText,
        summary: 'Summary text.',
      })),
      summarizeEmails: jest.fn().mockResolvedValue('Inbox markdown'),
      summarizeNewsItems: jest.fn().mockResolvedValue('News markdown'),
    };
    const scraperService = {
      scrapeBatch: jest.fn().mockResolvedValue([]),
      scrapeUrl: jest.fn().mockRejectedValue(new Error('should not scrape')),
    };
    const sseService = { broadcast: jest.fn() };
    const pushService = { sendDigestReadyNotification: jest.fn().mockResolvedValue(undefined) };

    const orchestrator = new DigestOrchestratorService(
      digestService as never,
      userService as never,
      gmailService as never,
      agentService as never,
      scraperService as never,
      sseService as never,
      pushService as never,
      rssService as never,
    );

    return {
      orchestrator,
      digestService,
      agentService,
      scraperService,
      sseService,
      rssService,
    };
  }

  it('completes digest when Gmail has 0 emails but news items exist', async () => {
    const h = createHarness({
      emails: [],
      newsItems: [
        {
          sourceId: 'vanguard',
          sourceName: 'Vanguard',
          url: 'https://www.vanguardngr.com/story-1',
          title: 'Story 1',
          description: 'Desc',
          fullText: 'Full text from RSS',
          publishedAt: new Date().toISOString(),
          contentMode: 'full_rss',
        },
      ],
    });

    await h.orchestrator.processUserDigest('user-1', { force: true });

    expect(h.scraperService.scrapeUrl).not.toHaveBeenCalled();
    expect(h.agentService.summarizeNewsItems).toHaveBeenCalledTimes(1);
    expect(h.digestService.upsertForUser).toHaveBeenLastCalledWith(
      'user-1',
      expect.any(Date),
      expect.objectContaining({ status: 'completed' }),
    );
  });

  it('marks no_emails only when both Gmail and news items are empty', async () => {
    const h = createHarness({ emails: [], newsItems: [] });
    await h.orchestrator.processUserDigest('user-1', { force: true });

    expect(h.digestService.upsertForUser).toHaveBeenLastCalledWith(
      'user-1',
      expect.any(Date),
      expect.objectContaining({ status: 'no_emails' }),
    );
    expect(h.sseService.broadcast).toHaveBeenLastCalledWith(
      'user-1',
      expect.objectContaining({ type: 'digest.no_emails' }),
    );
  });

  it('still completes digest with news items when Gmail fails', async () => {
    const h = createHarness({
      newsItems: [
        {
          sourceId: 'google-news-ng',
          sourceName: 'Google News (Nigeria)',
          url: 'https://news.google.com/rss/articles/xyz',
          title: 'Headline only story',
          description: 'Short snippet',
          publishedAt: new Date().toISOString(),
          contentMode: 'headline_only',
        },
      ],
    });
    const gmailFail = new Error('Gmail temporary outage');
    // Force gmail failure directly on the orchestrator's injected service
    (h.orchestrator as unknown as { gmailService: { fetchTodayEmailsForUser: jest.Mock } }).gmailService.fetchTodayEmailsForUser.mockRejectedValue(
      gmailFail,
    );

    await h.orchestrator.processUserDigest('user-1', { force: true });

    expect(h.scraperService.scrapeUrl).not.toHaveBeenCalled();
    expect(h.digestService.upsertForUser).toHaveBeenLastCalledWith(
      'user-1',
      expect.any(Date),
      expect.objectContaining({
        status: 'completed',
        summaryMarkdown: expect.stringContaining('Could not fetch Gmail updates'),
      }),
    );
  });

  it('completes digest with Gmail emails even when RSS fetching fails', async () => {
    const h = createHarness({
      newsThrows: true,
      emails: [
        {
          id: 'm1',
          subject: 'Weekly Update',
          from: 'sender@example.com',
          snippet: 'Hi',
          body: 'Hello world',
          urls: [],
        },
      ],
    });

    await h.orchestrator.processUserDigest('user-1', { force: true });

    expect(h.agentService.summarizeEmails).toHaveBeenCalledTimes(1);
    expect(h.digestService.upsertForUser).toHaveBeenLastCalledWith(
      'user-1',
      expect.any(Date),
      expect.objectContaining({
        status: 'completed',
        summaryMarkdown: expect.stringContaining('## Inbox'),
      }),
    );
  });

  it('attempts scrape for short scrape-mode RSS items and falls back to description on error', async () => {
    const h = createHarness({
      emails: [],
      newsItems: [
        {
          sourceId: 'bbc-world',
          sourceName: 'BBC News — World',
          url: 'https://www.bbc.co.uk/news/world-1',
          title: 'BBC World Story',
          description: 'Fallback RSS description.',
          publishedAt: new Date().toISOString(),
          contentMode: 'scrape',
        },
      ],
    });

    await h.orchestrator.processUserDigest('user-1', { force: true });

    expect(h.scraperService.scrapeUrl).toHaveBeenCalledWith('https://www.bbc.co.uk/news/world-1');
    expect(h.agentService.summarizeLink).toHaveBeenCalledWith(
      'https://www.bbc.co.uk/news/world-1',
      expect.objectContaining({ text: 'Fallback RSS description.' }),
      'BBC World Story',
    );
  });
});
