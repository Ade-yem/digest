import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../lib/api';
import { Card } from '../components/Card';

export function LoginPage() {
  const { status, setSessionFromToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [oauthError, setOauthError] = useState<string | null>(null);

  // Google OAuth callback lands here as /login?token=<jwt> or /login?error=missing_gmail_scope.
  useEffect(() => {
    const error = searchParams.get('error');
    const token = searchParams.get('token');
    if (!token && !error) return;

    const timer = setTimeout(() => {
      if (error === 'missing_gmail_scope') {
        setOauthError(
          'Gmail read-only access was not granted. Please sign in again and check the Gmail permission box on Google’s consent screen.',
        );
        navigate('/login', { replace: true });
        return;
      }

      if (token) {
        try {
          setSessionFromToken(token);
          navigate('/digest/today', { replace: true });
        } catch {
          setOauthError('Google sign-in did not complete. Please try again.');
          navigate('/login', { replace: true });
        }
      }
    }, 0);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (status === 'authenticated') {
    return <Navigate to="/digest/today" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink-50 dark:bg-ink-950">
      {/* Public Top Bar */}
      <header className="border-b border-ink-250 bg-white dark:border-ink-700 dark:bg-ink-900">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2 text-ink-900 dark:text-ink-50">
            <img
              src="/logo.png"
              alt="Updater logo"
              className="h-7 w-7 shrink-0 rounded-sm object-cover"
            />
            <span className="font-headline text-lg font-semibold tracking-tight">Updater</span>
          </div>
          <span className="font-mono text-xs font-medium text-ink-500 dark:text-ink-300">
            DAILY DIGEST AGENT
          </span>
        </div>
      </header>

      {/* Main Auth & Pitch Content */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-8 sm:px-6">
        <section className="flex flex-col gap-3">
          <h1 className="font-headline text-[28px] leading-[34px] font-semibold tracking-tight text-balance text-ink-900 dark:text-ink-50 sm:text-4xl sm:leading-tight">
            Your inbox, distilled into one morning read.
          </h1>
          <p className="max-w-prose text-sm leading-relaxed text-pretty text-ink-500 dark:text-ink-300 sm:text-base">
            Updater wakes up at your chosen hour, reads today’s emails, scrapes their linked articles,
            and delivers a clean Markdown summary straight to your offline-ready feed.
          </p>
        </section>

        <Card variant="outlined" className="flex flex-col gap-5 p-5">
          {oauthError && (
            <p role="alert" className="rounded-md bg-status-failed-bg px-3 py-2 text-sm text-status-failed">
              {oauthError}
            </p>
          )}

          <ul className="flex flex-col gap-3">
            <li className="flex items-start gap-3">
              <span
                className="material-symbols-outlined shrink-0 pt-0.5 text-[18px] text-accent-600 dark:text-accent-300"
                aria-hidden="true"
              >
                schedule
              </span>
              <span className="text-sm text-pretty text-ink-900 dark:text-ink-100">
                Runs once daily at your preferred local hour
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span
                className="material-symbols-outlined shrink-0 pt-0.5 text-[18px] text-accent-600 dark:text-accent-300"
                aria-hidden="true"
              >
                link
              </span>
              <span className="text-sm text-pretty text-ink-900 dark:text-ink-100">
                Extracts and cleans linked articles without layout noise
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span
                className="material-symbols-outlined shrink-0 pt-0.5 text-[18px] text-accent-600 dark:text-accent-300"
                aria-hidden="true"
              >
                bolt
              </span>
              <span className="text-sm text-pretty text-ink-900 dark:text-ink-100">
                Streams live via SSE and caches locally in IndexedDB
              </span>
            </li>
          </ul>

          <div className="flex flex-col gap-3 border-t border-ink-250 pt-4 dark:border-ink-700">
            <a
              href={authApi.googleRedirectUrl()}
              className="inline-flex w-full items-center justify-center gap-3 rounded-md bg-accent-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-accent-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:ring-offset-2 dark:bg-accent-500 dark:hover:bg-accent-600 dark:focus-visible:ring-accent-300"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>

            <div className="flex items-start gap-1.5 text-ink-500 dark:text-ink-300">
              <span className="material-symbols-outlined shrink-0 text-[16px]" aria-hidden="true">
                lock
              </span>
              <span className="text-xs text-pretty">
                Read-only Gmail access. Refresh tokens are encrypted at rest with AES-256-GCM.
              </span>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
