const mockLookup = jest.fn();
jest.mock('dns/promises', () => ({
  __esModule: true,
  lookup: (...args: unknown[]) => mockLookup(...args),
}));

import { assertSafePublicUrl, isPrivateOrReservedIp } from './url-guard';

describe('url-guard', () => {
  beforeEach(() => {
    mockLookup.mockReset();
  });

  describe('isPrivateOrReservedIp', () => {
    it.each([
      '127.0.0.1',
      '127.255.255.254',
      '10.0.0.1',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.10',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::',
      'fe80::1',
      'fc00::1',
      'fd12::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      'not-an-ip',
    ])('blocks private/reserved/invalid address %s', (ip) => {
      expect(isPrivateOrReservedIp(ip)).toBe(true);
    });

    it.each(['93.184.216.34', '8.8.8.8', '172.15.0.1', '172.32.0.1', '2606:2800:220:1:248:1893:25c8:1946'])(
      'allows public address %s',
      (ip) => {
        expect(isPrivateOrReservedIp(ip)).toBe(false);
      },
    );
  });

  describe('assertSafePublicUrl', () => {
    it('rejects non-http/https protocols', async () => {
      await expect(assertSafePublicUrl('file:///etc/passwd')).rejects.toThrow(/Unsupported URL protocol/);
      await expect(assertSafePublicUrl('ftp://example.com/file')).rejects.toThrow(/Unsupported URL protocol/);
      expect(mockLookup).not.toHaveBeenCalled();
    });

    it('rejects literal private IP URLs without DNS lookup', async () => {
      await expect(assertSafePublicUrl('http://127.0.0.1:8080/')).rejects.toThrow(/Blocked private/);
      await expect(assertSafePublicUrl('http://169.254.169.254/latest/meta-data/')).rejects.toThrow(/Blocked private/);
      expect(mockLookup).not.toHaveBeenCalled();
    });

    it('rejects hostnames that resolve to any private IP', async () => {
      mockLookup.mockResolvedValueOnce([
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.5', family: 4 },
      ]);
      await expect(assertSafePublicUrl('https://rebind.example.com/')).rejects.toThrow(/Blocked private/);
    });

    it('rejects hostnames with zero DNS records', async () => {
      mockLookup.mockResolvedValueOnce([]);
      await expect(assertSafePublicUrl('https://empty.example.com/')).rejects.toThrow(/no records/);
    });

    it('allows hostnames resolving exclusively to public IPs', async () => {
      mockLookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
      await expect(assertSafePublicUrl('https://example.com/news')).resolves.toBeUndefined();
    });
  });
});
