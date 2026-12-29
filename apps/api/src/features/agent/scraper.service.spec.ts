const mockLookup = jest.fn();
jest.mock('dns/promises', () => ({
  __esModule: true,
  lookup: (...args: unknown[]) => mockLookup(...args),
}));

import { ScraperService } from './scraper.service';

describe('ScraperService SSRF protection', () => {
  let service: ScraperService;
  const originalFetch = global.fetch;

  beforeEach(() => {
    service = new ScraperService();
    global.fetch = jest.fn();
    mockLookup.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects non-http/https schemes without calling fetch', async () => {
    await expect(service.scrapeUrl('file:///etc/passwd')).rejects.toThrow();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejects loopback and link-local metadata IPs without calling fetch', async () => {
    mockLookup.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);
    await expect(
      service.scrapeUrl('http://127.0.0.1:3000/health'),
    ).rejects.toThrow();

    mockLookup.mockResolvedValueOnce([
      { address: '169.254.169.254', family: 4 },
    ]);
    await expect(
      service.scrapeUrl('http://169.254.169.254/latest/meta-data/'),
    ).rejects.toThrow();

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('allows public IP addresses and fetches HTML', async () => {
    mockLookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'text/html; charset=utf-8' },
      text: async () => '<html><title>Hello</title><body>World</body></html>',
    });

    const res = await service.scrapeUrl('https://example.com/article');
    expect(res.title).toBe('Hello');
    expect(res.text).toBe('World');
  });
});
