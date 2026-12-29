import { GmailService } from './gmail.service';
import { google } from 'googleapis';

jest.mock('googleapis', () => {
  const list = jest.fn().mockResolvedValue({ data: { messages: [] } });
  return {
    google: {
      auth: {
        OAuth2: jest.fn().mockImplementation(() => ({
          setCredentials: jest.fn(),
        })),
      },
      gmail: jest.fn(() => ({
        users: { messages: { list } },
      })),
    },
  };
});

describe('GmailService 24-hour window', () => {
  it('queries Gmail using a rolling 24-hour window', async () => {
    const fixedNow = 1_798_530_600_000;
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(fixedNow);

    const repo = {
      getDecryptedRefreshToken: jest.fn().mockResolvedValue('refresh-token'),
    };
    const service = new GmailService(repo as never);

    await service.fetchTodayEmailsForUser('user-1');

    const gmailInstance = (google.gmail as jest.Mock).mock.results[0].value;
    const expectedTimestamp = Math.floor((fixedNow - 24 * 60 * 60 * 1000) / 1000);
    expect(gmailInstance.users.messages.list).toHaveBeenCalledWith({
      userId: 'me',
      q: `after:${expectedTimestamp}`,
    });

    nowSpy.mockRestore();
  });
});
