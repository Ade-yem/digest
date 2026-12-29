import type { ReactNode } from 'react';
import { AlertCircleIcon } from './icons';
import { Card } from './Card';
import { Button } from './Button';

export function DigestSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading digest">
      <div className="h-6 w-48 rounded bg-ink-200 dark:bg-ink-800" />
      <div className="space-y-2.5">
        <div className="h-4 w-full rounded bg-ink-200 dark:bg-ink-800" />
        <div className="h-4 w-5/6 rounded bg-ink-200 dark:bg-ink-800" />
        <div className="h-4 w-4/6 rounded bg-ink-200 dark:bg-ink-800" />
      </div>
      <div className="h-28 w-full rounded bg-ink-200 dark:bg-ink-800" />
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Loading digest history">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 rounded border border-ink-250 bg-white dark:border-ink-700 dark:bg-ink-900" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card variant="action" className="flex flex-col items-start gap-3">
      {icon && (
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-accent-600 border border-ink-250 dark:border-ink-700 dark:bg-ink-950 dark:text-accent-300">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <h2 className="font-headline text-lg font-semibold text-ink-900 dark:text-ink-50">{title}</h2>
        {description && (
          <p className="text-sm leading-relaxed text-ink-500 dark:text-ink-300">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </Card>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card
      variant="outlined"
      className="flex items-start gap-3 border-status-failed/40 bg-status-failed-bg dark:bg-status-failed-bg/15"
    >
      <AlertCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-status-failed" />
      <div className="flex-1 space-y-3">
        <p className="text-sm font-medium text-status-failed">{message}</p>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry} className="py-1.5 text-xs">
            Try again
          </Button>
        )}
      </div>
    </Card>
  );
}
