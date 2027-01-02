import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return { ...actual, authApi: { refresh: vi.fn() } };
});

const DAY = 24 * 60 * 60;

function makeToken(ageSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: 'user-1', email: 'a@example.com', iat: now - ageSeconds, exp: now + 7 * DAY };
  return `header.${btoa(JSON.stringify(payload))}.signature`;
}

function Status() {
  return <p>{useAuth().status}</p>;
}

const open = () =>
  render(
    <AuthProvider>
      <Status />
    </AuthProvider>,
  );

describe('AuthProvider session renewal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('stores a fresh token when the saved one is more than a day old', async () => {
    const fresh = makeToken(0);
    localStorage.setItem('auth_token', makeToken(2 * DAY));
    vi.mocked(authApi.refresh).mockResolvedValue({ token: fresh });

    open();

    await waitFor(() => expect(localStorage.getItem('auth_token')).toBe(fresh));
    expect(screen.getByText('authenticated')).toBeInTheDocument();
  });

  it('does not renew a recent token', () => {
    localStorage.setItem('auth_token', makeToken(60));
    open();
    expect(authApi.refresh).not.toHaveBeenCalled();
  });

  it('stays signed in when renewal fails, for example offline', async () => {
    const saved = makeToken(2 * DAY);
    localStorage.setItem('auth_token', saved);
    vi.mocked(authApi.refresh).mockRejectedValue(new Error('offline'));

    open();

    await waitFor(() => expect(authApi.refresh).toHaveBeenCalled());
    expect(localStorage.getItem('auth_token')).toBe(saved);
    expect(screen.getByText('authenticated')).toBeInTheDocument();
  });
});
