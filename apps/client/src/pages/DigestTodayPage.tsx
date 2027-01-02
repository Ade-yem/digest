import { useState } from 'react';
import { useDigest } from '../hooks/useDigest';
import { toDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { SwipeableDigestDeck } from '../components/SwipeableDigestDeck';
import { Button } from '../components/Button';
import { DigestSkeleton, EmptyState, ErrorState } from '../components/StateViews';
import { ClockIcon, RefreshIcon } from '../components/icons';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function DigestTodayPage() {
  const { today, todayError, refreshToday, triggerRefresh, setCardPinned, isRefreshing, liveStatus } = useDigest();
  const [pinError, setPinError] = useState<string | null>(null);

  const headerDate = today ? toDate(today.digestDate) : new Date();
  const isBusy = isRefreshing || liveStatus === 'processing';

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4 border-b border-ink-250 pb-5 dark:border-ink-700">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-ink-400">
            {dateFormatter.format(headerDate)}
          </p>
          <h1 className="mt-1 font-headline text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50">
            Today’s digest
          </h1>
        </div>
        <div className="flex items-center gap-2 pt-1" aria-live="polite">
          <StatusBadge status={liveStatus} />
          <Button
            variant="icon"
            onClick={() => triggerRefresh().catch(() => {})}
            disabled={isBusy}
            aria-label={isBusy ? 'Digest generation in progress' : 'Generate digest now'}
            title={isBusy ? 'Generating…' : 'Generate digest now'}
            className="h-8 w-8"
            icon={<RefreshIcon className={`h-4 w-4 ${isBusy ? 'animate-spin' : ''}`} />}
          />
        </div>
      </div>

      {today === undefined && !todayError && <DigestSkeleton />}

      {todayError && <ErrorState message={todayError} onRetry={refreshToday} />}

      {today === null && !todayError && (
        <EmptyState
          icon={<ClockIcon className="h-5 w-5" />}
          title={liveStatus === 'processing' ? 'Generating today’s digest…' : 'No digest generated yet'}
          description={
            liveStatus === 'processing'
              ? 'Reading your emails and following any links — this usually takes under a minute.'
              : 'Your scheduled delivery runs at your chosen UTC hour, or you can compile today’s inbox now.'
          }
          action={
            liveStatus !== 'processing' ? (
              <Button
                variant="primary"
                onClick={() => triggerRefresh().catch(() => {})}
                disabled={isBusy}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    auto_awesome
                  </span>
                }
              >
                Generate now
              </Button>
            ) : undefined
          }
        />
      )}

      {today && today.status === 'processing' && (
        <EmptyState
          icon={<ClockIcon className="h-5 w-5 animate-spin" />}
          title="Generating today’s digest…"
          description="Reading your emails and following any links — this usually takes under a minute."
        />
      )}

      {today && today.status === 'failed' && (
        <ErrorState message="Digest generation failed for today. It will try again tomorrow." onRetry={refreshToday} />
      )}

      {today && today.status === 'no_emails' && (
        <EmptyState title="No emails today" description="Nothing came in for the digest window today." />
      )}

      {today && today.status === 'completed' && (
        <article className="space-y-6">
          {pinError && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {pinError}
            </p>
          )}
          <SwipeableDigestDeck
            links={today.linksProcessed ?? []}
            onTogglePin={(url, pinned) => {
              setPinError(null);
              setCardPinned(today.id, url, pinned).catch(() =>
                setPinError('Could not save your pin. Please try again.'),
              );
            }}
          />
        </article>
      )}
    </div>
  );
}
