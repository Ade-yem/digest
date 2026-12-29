import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { DigestDto } from '@repo/shared';
import { ApiError, digestApi, toDate } from '../lib/api';
import { DigestSummary } from '../components/DigestSummary';
import { LinksList } from '../components/LinksList';
import { StatusBadge } from '../components/StatusBadge';
import { DigestSkeleton, EmptyState, ErrorState } from '../components/StateViews';
import { ChevronLeftIcon } from '../components/icons';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

export function DigestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [digest, setDigest] = useState<DigestDto | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const load = async () => {
      setDigest(undefined);
      setError(null);
      try {
        const result = await digestApi.getById(id);
        if (!cancelled) setDigest(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load this digest.');
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <div>
      <Link
        to="/digest/history"
        className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-accent-600 hover:underline dark:text-accent-300"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        Back to archive
      </Link>

      {digest === undefined && !error && <DigestSkeleton />}

      {error && <ErrorState message={error} />}

      {digest && (
        <article className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-250 pb-5 dark:border-ink-700">
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50">
              {dateFormatter.format(toDate(digest.digestDate))}
            </h1>
            <StatusBadge status={digest.status} />
          </div>

          {digest.status === 'completed' && (
            <>
              <DigestSummary markdown={digest.summaryMarkdown} />
              <LinksList links={digest.linksProcessed ?? []} />
            </>
          )}

          {digest.status === 'failed' && (
            <ErrorState message="Digest generation failed for this day." />
          )}

          {digest.status === 'no_emails' && <EmptyState title="No emails that day" />}
        </article>
      )}
    </div>
  );
}
