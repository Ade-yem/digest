import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DigestTodayPage } from './DigestTodayPage';
import { DigestProvider } from '../contexts/DigestContext';
import { digestApi } from '../lib/api';

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ token: null, status: 'authenticated' }),
}));
vi.mock('../hooks/useVoiceAnnouncements', () => ({
  useVoiceAnnouncements: () => ({ speak: vi.fn() }),
}));
vi.mock('../hooks/useNotifications', () => ({ useNotifications: () => ({}) }));
vi.mock('../lib/api', () => ({
  digestApi: { getToday: vi.fn(), pinCard: vi.fn() },
  toDate: (value: string) => new Date(value),
}));

const digest = {
  id: 'digest-1',
  digestDate: '2027-01-02T00:00:00.000Z',
  status: 'completed',
  linksProcessed: [{ url: 'https://example.com/a', title: 'Story A' }],
};

async function renderInListMode() {
  const user = userEvent.setup();
  render(
    <DigestProvider>
      <DigestTodayPage />
    </DigestProvider>,
  );
  await user.click(await screen.findByRole('button', { name: 'List' }));
  return user;
}

describe('DigestTodayPage pinning', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(digestApi.getToday).mockResolvedValue(digest as never);
  });

  it('updates the card before the server answers', async () => {
    vi.mocked(digestApi.pinCard).mockReturnValue(new Promise(() => {}));
    const user = await renderInListMode();

    await user.click(screen.getByRole('button', { name: 'Pin card' }));

    expect(screen.getByRole('button', { name: 'Unpin card' })).toBeDefined();
    expect(digestApi.pinCard).toHaveBeenCalledWith('digest-1', 'https://example.com/a', true);
  });

  it('reverts and reports the error when saving fails', async () => {
    vi.mocked(digestApi.pinCard).mockRejectedValue(new Error('nope'));
    const user = await renderInListMode();

    await user.click(screen.getByRole('button', { name: 'Pin card' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('pin'));
    expect(screen.getByRole('button', { name: 'Pin card' })).toBeDefined();
  });
});
