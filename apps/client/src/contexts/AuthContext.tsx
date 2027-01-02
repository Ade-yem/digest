import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, clearToken, getToken, setToken as persistToken, UNAUTHORIZED_EVENT } from '../lib/api';
import { decodeJwt, isTokenExpired } from '../lib/jwt';
import { AuthContext, type AuthStatus, type AuthUser } from './auth-context';

const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

function buildUserFromToken(token: string, extra?: { name?: string; image?: string | null }): AuthUser | null {
  const payload = decodeJwt(token);
  if (!payload || isTokenExpired(payload)) return null;
  return {
    id: payload.sub,
    email: payload.email,
    name: extra?.name,
    image: extra?.image,
  };
}

function readInitialSession(): { token: string | null; user: AuthUser | null; status: AuthStatus } {
  const existing = getToken();
  if (existing) {
    const restored = buildUserFromToken(existing);
    if (restored) return { token: existing, user: restored, status: 'authenticated' };
    clearToken();
  }
  return { token: null, user: null, status: 'unauthenticated' };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [{ token, user, status }, setSession] = useState(readInitialSession);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearToken();
      setSession({ token: null, user: null, status: 'unauthenticated' });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  // Renew on open and on return to the app: an installed PWA can stay in memory for days.
  useEffect(() => {
    const renew = async () => {
      const current = getToken();
      if (!current || document.visibilityState !== 'visible') return;
      const issuedAt = decodeJwt(current)?.iat;
      if (!issuedAt || Date.now() - issuedAt * 1000 < RENEW_AFTER_MS) return;

      try {
        const { token: renewed } = await authApi.refresh();
        // Signed out or switched account while waiting: keep what is there now.
        if (getToken() !== current) return;
        persistToken(renewed);
        setSession((session) => ({ ...session, token: renewed }));
      } catch {
        // Offline or server down: the current token still works. A 401 signs out above.
      }
    };

    void renew();
    document.addEventListener('visibilitychange', renew);
    return () => document.removeEventListener('visibilitychange', renew);
  }, []);

  const applySession = useCallback((newToken: string, extra?: { name?: string; image?: string | null }) => {
    const nextUser = buildUserFromToken(newToken, extra);
    if (!nextUser) throw new Error('Received an invalid session token.');
    persistToken(newToken);
    setSession({ token: newToken, user: nextUser, status: 'authenticated' });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await authApi.login(email, password);
      applySession(result.token, { name: result.user.name, image: result.user.image });
    },
    [applySession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await authApi.register(name, email, password);
      applySession(result.token, { name: result.user.name, image: result.user.image });
    },
    [applySession],
  );

  const setSessionFromToken = useCallback(
    (newToken: string) => {
      applySession(newToken);
    },
    [applySession],
  );

  const logout = useCallback(() => {
    clearToken();
    setSession({ token: null, user: null, status: 'unauthenticated' });
  }, []);

  const value = useMemo(
    () => ({ user, token, status, login, register, logout, setSessionFromToken }),
    [user, token, status, login, register, logout, setSessionFromToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
