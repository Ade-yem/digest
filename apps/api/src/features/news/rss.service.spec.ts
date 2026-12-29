import { RssService } from './rss.service';
import * as urlGuard from '../../common/utils/url-guard';

jest.mock('../../common/utils/url-guard', () => ({
  assertSafePublicUrl: jest.fn().mockResolvedValue(undefined),
}));

function makeRssXml(items: Array<{ title: string; link: string; desc?: string; content?: string; pubDate?: string }>) {
  const itemXml = items
    .map(
      (i) => `
      <item>
        <title><![CDATA[${i.title}]]></title>
        <link>${i.link}</link>
        <description><![CDATA[${i.desc ?? ''}]]></description>
        ${i.content ? `<content:encoded><![CDATA[${i.content}]]></content:encoded>` : ''}
        ${i.pubDate ? `<pubDate>${i.pubDate}</pubDate>` : ''}
      </item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
      <channel><title>Test Feed</title>${itemXml}</channel>
    </rss>`;
}

describe('RssService', () => {
  let service: RssService;
  const originalFetch = global.fetch;

  beforeEach(() => {
    service = new RssService();
    global.fetch = jest.fn();
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('parses full_rss content:encoded, filters >24h items, and caches for 30 min', async () => {
    const recent = new Date(Date.now() - 2 * 60 * 60 * 1000).toUTCString();
    const stale = new Date(Date.now() - 48 * 60 * 60 * 1000).toUTCString();

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      text: async () =>
        makeRssXml([
          {
            title: 'Fresh Vanguard Story',
            link: 'https://www.vanguardngr.com/fresh?utm_source=rss',
            desc: 'Short desc',
            content: '<p>Full <strong>article body</strong> here.</p>',
            pubDate: recent,
          },
          {
            title: 'Old Story',
            link: 'https://www.vanguardngr.com/old',
            desc: 'Old desc',
            pubDate: stale,
          },
        ]),
    });

    const first = await service.fetchForUser(['vanguard'], []);
    expect(first).toHaveLength(1);
    expect(first[0].title).toBe('Fresh Vanguard Story');
    expect(first[0].fullText).toContain('Full article body here.');
    expect(first[0].contentMode).toBe('full_rss');

    const second = await service.fetchForUser(['vanguard'], []);
    expect(second).toHaveLength(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('deduplicates by canonical URL and normalized title across sources', async () => {
    const recent = new Date(Date.now() - 60 * 60 * 1000).toUTCString();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          makeRssXml([
            {
              title: 'Breaking: Policy Update!',
              link: 'https://example.com/policy/?utm_source=a',
              desc: 'Punch version',
              pubDate: recent,
            },
          ]),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          makeRssXml([
            {
              title: 'Breaking: Policy Update!',
              link: 'https://example.com/policy?utm_source=b',
              desc: 'Tribune version',
              pubDate: recent,
            },
          ]),
      });

    const items = await service.fetchForUser(['punch', 'tribune'], []);
    expect(items).toHaveLength(1);
  });

  it('encodes interestKeywords into Google News search RSS and handles failures gracefully', async () => {
    const recent = new Date(Date.now() - 60 * 60 * 1000).toUTCString();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          makeRssXml([
            {
              title: 'Nigerian Fintech Raises Round',
              link: 'https://news.google.com/rss/articles/abc123',
              desc: 'Summary snippet',
              pubDate: recent,
            },
          ]),
      })
      .mockRejectedValueOnce(new Error('network error'));

    const items = await service.fetchForUser([], ['Nigerian startups', 'failing topic']);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('https://news.google.com/rss/search?q=Nigerian%20startups'),
      expect.any(Object),
    );
    expect(items).toHaveLength(1);
    expect(items[0].contentMode).toBe('headline_only');
    expect(items[0].keyword).toBe('Nigerian startups');
  });

  it('checks assertSafePublicUrl before fetching', async () => {
    (urlGuard.assertSafePublicUrl as jest.Mock).mockRejectedValueOnce(
      new Error('Blocked private IP'),
    );
    const items = await service.fetchForUser(['bbc-world'], []);
    expect(items).toHaveLength(0);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('caps items to 3 per source and 15 total across many sources', async () => {
    const recent = new Date(Date.now() - 30 * 60 * 1000).toUTCString();
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => ({
      ok: true,
      text: async () =>
        makeRssXml(
          Array.from({ length: 6 }, (_, i) => ({
            title: `${url} Unique Story ${i}`,
            link: `${url.replace(/[^a-z0-9]/gi, '')}.example.com/story-${i}`,
            desc: 'Story description',
            pubDate: recent,
          })),
        ),
    }));

    const singleSource = await service.fetchForUser(['bbc-world'], []);
    expect(singleSource).toHaveLength(3);

    const manySources = await service.fetchForUser(
      ['punch', 'tribune', 'vanguard', 'premium-times', 'channels-tv', 'al-jazeera', 'cgtn-world'],
      [],
    );
    expect(manySources).toHaveLength(15);
  });
});
