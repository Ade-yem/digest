import type { LinkSummary } from '@repo/shared';
import { InteractiveCardLink } from './Card';

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function LinksList({ links }: { links: LinkSummary[] }) {
  if (!links.length) return null;

  return (
    <section className="space-y-3 border-t border-ink-250 pt-6 dark:border-ink-700">
      <h2 className="font-headline text-lg font-semibold text-ink-900 dark:text-ink-50">
        Sources &amp; linked reads
      </h2>
      <div className="space-y-2.5">
        {links.map((link) => (
          <InteractiveCardLink key={link.url} href={link.url} className="p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium text-accent-600 dark:text-accent-300">
                {getHostname(link.url)}
              </span>
              <span className="material-symbols-outlined text-[16px] text-ink-400" aria-hidden="true">
                open_in_new
              </span>
            </div>
            <h3 className="text-sm font-semibold text-ink-900 dark:text-ink-50">
              {link.title || link.anchorText || link.url}
            </h3>
            {link.summary && (
              <p className="mt-1 text-xs leading-relaxed text-ink-500 dark:text-ink-300">{link.summary}</p>
            )}
          </InteractiveCardLink>
        ))}
      </div>
    </section>
  );
}
