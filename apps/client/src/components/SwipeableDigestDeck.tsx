import { useState, useRef } from 'react';
import type { LinkSummary } from '@repo/shared';

interface SwipeableDigestDeckProps {
  links: LinkSummary[];
  onTogglePin?: (url: string, pinned: boolean) => void;
}

interface HistoryEntry {
  url: string;
  prevRead: boolean;
  prevPinned: boolean;
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function SwipeableDigestDeck({
  links,
  onTogglePin,
}: SwipeableDigestDeckProps) {
  const [viewMode, setViewMode] = useState<'swipe' | 'list'>('swipe');
  const [filter, setFilter] = useState<'all' | 'pinned'>('all');
  const [readUrls, setReadUrls] = useState<Set<string>>(() => new Set());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);

  if (!links.length) {
    return (
      <p className="text-sm text-ink-500 dark:text-ink-300">
        No digest cards available for today.
      </p>
    );
  }

  const filteredLinks =
    filter === 'pinned' ? links.filter((l) => l.pinned) : links;
  const visibleQueue = filteredLinks.filter((l) => !readUrls.has(l.url));
  const activeCard = visibleQueue[0];

  const markCurrentRead = () => {
    if (!activeCard) return;
    setHistory((h) => [
      ...h,
      {
        url: activeCard.url,
        prevRead: readUrls.has(activeCard.url),
        prevPinned: Boolean(activeCard.pinned),
      },
    ]);
    setReadUrls((prev) => {
      const next = new Set(prev);
      next.add(activeCard.url);
      return next;
    });
  };

  const togglePinAndAdvance = () => {
    if (!activeCard) return;
    const nextPinned = !activeCard.pinned;
    setHistory((h) => [
      ...h,
      {
        url: activeCard.url,
        prevRead: readUrls.has(activeCard.url),
        prevPinned: Boolean(activeCard.pinned),
      },
    ]);
    onTogglePin?.(activeCard.url, nextPinned);
    setReadUrls((prev) => {
      const next = new Set(prev);
      next.add(activeCard.url);
      return next;
    });
  };

  const handleUndo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setReadUrls((prev) => {
      const next = new Set(prev);
      if (last.prevRead) next.add(last.url);
      else next.delete(last.url);
      return next;
    });
    const currentCard = links.find((l) => l.url === last.url);
    if (currentCard && Boolean(currentCard.pinned) !== last.prevPinned) {
      onTogglePin?.(last.url, last.prevPinned);
    }
  };

  const handleReset = () => {
    setReadUrls(new Set());
    setHistory([]);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    startXRef.current = e.clientX;
    setDragX(0);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const clamped = Math.max(-110, Math.min(110, e.clientX - startXRef.current));
    setDragX(clamped);
  };

  const handlePointerEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragX > 56) {
      markCurrentRead();
    } else if (dragX < -56) {
      togglePinAndAdvance();
    }
    setDragX(0);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2" role="tablist" aria-label="Card filter">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              filter === 'all'
                ? 'border-ink-900 bg-ink-900 text-white dark:border-ink-100 dark:bg-ink-100 dark:text-ink-900'
                : 'border-ink-250 bg-white text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-200'
            }`}
          >
            All ({links.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'pinned'}
            onClick={() => setFilter('pinned')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              filter === 'pinned'
                ? 'border-ink-900 bg-ink-900 text-white dark:border-ink-100 dark:bg-ink-100 dark:text-ink-900'
                : 'border-ink-250 bg-white text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-200'
            }`}
          >
            Pinned ({links.filter((l) => l.pinned).length})
          </button>
        </div>

        <div
          className="inline-flex rounded-lg border border-ink-250 p-0.5 dark:border-ink-700"
          role="group"
          aria-label="Digest view mode"
        >
          <button
            type="button"
            onClick={() => setViewMode('swipe')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === 'swipe'
                ? 'bg-ink-900 text-white dark:bg-ink-100 dark:text-ink-900'
                : 'text-ink-500 hover:text-ink-900 dark:text-ink-300'
            }`}
          >
            Swipe
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === 'list'
                ? 'bg-ink-900 text-white dark:bg-ink-100 dark:text-ink-900'
                : 'text-ink-500 hover:text-ink-900 dark:text-ink-300'
            }`}
          >
            List
          </button>
        </div>
      </div>

      {viewMode === 'swipe' ? (
        activeCard ? (
          <div className="space-y-4">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              style={{
                transform: `translateX(${dragX}px)`,
                transition: isDragging ? 'none' : 'transform 180ms ease-out',
              }}
              className="cursor-grab select-none rounded-2xl border border-ink-250 bg-white p-5 shadow-sm active:cursor-grabbing dark:border-ink-700 dark:bg-ink-800"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-accent-600 dark:text-accent-300">
                  {getHostname(activeCard.url)}
                </span>
                <div className="flex items-center gap-2">
                  {activeCard.pinned && (
                    <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[11px] font-medium text-accent-700 dark:bg-accent-900/40 dark:text-accent-300">
                      Pinned
                    </span>
                  )}
                  <span className="text-[11px] text-ink-400">
                    {visibleQueue.length} left
                  </span>
                </div>
              </div>

              <a
                href={activeCard.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <h3 className="font-headline text-base font-semibold text-ink-900 hover:underline dark:text-ink-50">
                  {activeCard.title || activeCard.anchorText || activeCard.url}
                </h3>
              </a>

              {activeCard.summary && (
                <p className="mt-3 text-sm leading-relaxed text-ink-600 dark:text-ink-200">
                  {activeCard.summary}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="rounded-lg border border-ink-250 px-3 py-2 text-xs font-medium text-ink-700 disabled:opacity-40 dark:border-ink-700 dark:text-ink-200"
              >
                Undo
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePinAndAdvance}
                  className="rounded-lg border border-ink-250 px-3 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-700"
                >
                  {activeCard.pinned ? 'Unpin & next' : 'Pin for later'}
                </button>
                <button
                  type="button"
                  onClick={markCurrentRead}
                  className="rounded-lg bg-ink-900 px-4 py-2 text-xs font-medium text-white hover:bg-ink-800 dark:bg-ink-100 dark:text-ink-900"
                >
                  Mark read
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-ink-250 bg-white p-6 text-center dark:border-ink-700 dark:bg-ink-800">
            <p className="text-sm font-medium text-ink-900 dark:text-ink-50">
              All caught up!
            </p>
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">
              You have triaged all {filteredLinks.length} cards.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-4 rounded-lg border border-ink-250 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200"
            >
              Review again
            </button>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {filteredLinks.map((link) => (
            <div
              key={link.url}
              className="rounded-xl border border-ink-250 bg-white p-4 dark:border-ink-700 dark:bg-ink-800"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-accent-600 dark:text-accent-300">
                  {getHostname(link.url)}
                </span>
                {onTogglePin && (
                  <button
                    type="button"
                    onClick={() => onTogglePin(link.url, !link.pinned)}
                    aria-label={link.pinned ? 'Unpin card' : 'Pin card'}
                    className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
                      link.pinned
                        ? 'bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-300'
                        : 'text-ink-400 hover:text-ink-700 dark:hover:text-ink-200'
                    }`}
                  >
                    {link.pinned ? 'Pinned' : 'Pin'}
                  </button>
                )}
              </div>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <h3 className="text-sm font-semibold text-ink-900 hover:underline dark:text-ink-50">
                  {link.title || link.anchorText || link.url}
                </h3>
              </a>
              {link.summary && (
                <p className="mt-1.5 text-xs leading-relaxed text-ink-500 dark:text-ink-300">
                  {link.summary}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
