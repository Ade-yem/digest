import type { DigestDto } from '@repo/shared';
import { toDate } from '../lib/api';
import { stripMarkdown, truncate } from '../lib/text';
import { StatusBadge } from './StatusBadge';
import { InteractiveCardLink } from './Card';
import { Badge } from './Badge';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

export function DigestCard({ digest }: { digest: DigestDto }) {
  const snippet = digest.status === 'completed' ? truncate(stripMarkdown(digest.summaryMarkdown), 160) : null;
  const linkCount = digest.linksProcessed?.length ?? 0;

  return (
    <li>
      <InteractiveCardLink to={`/digest/history/${digest.id}`}>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-xs font-medium text-ink-500 dark:text-ink-300">
            {dateFormatter.format(toDate(digest.digestDate))}
          </span>
          <div className="flex items-center gap-2">
            {linkCount > 0 && (
              <Badge variant="numeric">
                {linkCount} {linkCount === 1 ? 'link' : 'links'}
              </Badge>
            )}
            <StatusBadge status={digest.status} />
          </div>
        </div>
        {snippet && (
          <p className="mt-2.5 text-sm leading-relaxed text-ink-700 dark:text-ink-200">{snippet}</p>
        )}
      </InteractiveCardLink>
    </li>
  );
}
