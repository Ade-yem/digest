import { useState } from 'react';
import { NEWS_SOURCES, type NewsRegion, type NewsSource } from '@repo/shared';
import { Badge } from './Badge';
import { Button } from './Button';

const MAX_KEYWORDS = 10;

const MODE_LABELS: Record<NewsSource['contentMode'], string> = {
  full_rss: 'Full text',
  scrape: 'Web',
  headline_only: 'Headlines',
};

const REGION_META: Array<{ key: NewsRegion; title: string }> = [
  { key: 'nigeria', title: 'Nigeria' },
  { key: 'global', title: 'Global' },
];

export interface NewsPreferencesFieldsProps {
  selectedSources: string[];
  onSourcesChange: (next: string[]) => void;
  keywords: string[];
  onKeywordsChange: (next: string[]) => void;
}

export function NewsPreferencesFields({
  selectedSources,
  onSourcesChange,
  keywords,
  onKeywordsChange,
}: NewsPreferencesFieldsProps) {
  const [draftKeyword, setDraftKeyword] = useState('');
  const [keywordError, setKeywordError] = useState<string | null>(null);

  const toggleSource = (id: string) => {
    if (selectedSources.includes(id)) {
      onSourcesChange(selectedSources.filter((s) => s !== id));
    } else {
      onSourcesChange([...selectedSources, id]);
    }
  };

  const toggleRegion = (region: NewsRegion) => {
    const regionIds = NEWS_SOURCES.filter((s) => s.region === region).map((s) => s.id);
    const allSelected = regionIds.every((id) => selectedSources.includes(id));
    if (allSelected) {
      onSourcesChange(selectedSources.filter((id) => !regionIds.includes(id)));
    } else {
      const merged = new Set([...selectedSources, ...regionIds]);
      onSourcesChange(Array.from(merged));
    }
  };

  const addKeyword = () => {
    setKeywordError(null);
    const trimmed = draftKeyword.trim();
    if (!trimmed) return;
    if (trimmed.length < 2) {
      setKeywordError('Keyword must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 50) {
      setKeywordError('Keyword must be at most 50 characters.');
      return;
    }
    if (keywords.length >= MAX_KEYWORDS) {
      setKeywordError(`You can add up to ${MAX_KEYWORDS} keywords.`);
      return;
    }
    if (keywords.some((k) => k.toLowerCase() === trimmed.toLowerCase())) {
      setKeywordError('That keyword is already added.');
      return;
    }
    onKeywordsChange([...keywords, trimmed]);
    setDraftKeyword('');
  };

  const removeKeyword = (kw: string) => {
    onKeywordsChange(keywords.filter((item) => item !== kw));
  };

  return (
    <div className="space-y-6">
      {/* News Outlets */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink-900 dark:text-ink-50">News outlets</h3>
            <p className="text-xs text-ink-500 dark:text-ink-300">
              Select outlets to include alongside your daily inbox summary.
            </p>
          </div>
          <Badge variant="numeric">{selectedSources.length} selected</Badge>
        </div>

        {REGION_META.map(({ key, title }) => {
          const sources = NEWS_SOURCES.filter((s) => s.region === key);
          const allSelected = sources.every((s) => selectedSources.includes(s.id));

          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-400">
                  {title}
                </span>
                <button
                  type="button"
                  onClick={() => toggleRegion(key)}
                  className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-300"
                >
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {sources.map((source) => {
                  const active = selectedSources.includes(source.id);
                  return (
                    <button
                      key={source.id}
                      type="button"
                      onClick={() => toggleSource(source.id)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] flex-col items-start justify-center rounded border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:focus-visible:ring-accent-300 ${
                        active
                          ? 'border-accent-600 bg-accent-50 dark:border-accent-300 dark:bg-accent-900/35'
                          : 'border-ink-250 bg-ink-50 hover:bg-ink-100 dark:border-ink-700 dark:bg-ink-950 dark:hover:bg-ink-800'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink-900 dark:text-ink-50">
                          {source.name}
                        </span>
                        <span className="font-mono text-[10px] text-ink-400">
                          {MODE_LABELS[source.contentMode]}
                        </span>
                      </div>
                      <span className="mt-0.5 text-[11px] leading-snug text-ink-500 dark:text-ink-300">
                        {source.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interest Keywords */}
      <div className="space-y-3 border-t border-ink-250 pt-5 dark:border-ink-700">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink-900 dark:text-ink-50">
              Interest keywords
            </h3>
            <p className="text-xs text-ink-500 dark:text-ink-300">
              Topics we search via Google News RSS (e.g., AI, fintech, Nigerian economy).
            </p>
          </div>
          <Badge variant="numeric">
            {keywords.length} / {MAX_KEYWORDS}
          </Badge>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={draftKeyword}
            onChange={(e) => {
              setDraftKeyword(e.target.value);
              if (keywordError) setKeywordError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addKeyword();
              }
            }}
            placeholder="Add a topic keyword…"
            aria-label="Interest keyword"
            className="min-h-[44px] flex-1 rounded-md border border-ink-250 bg-ink-50 px-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-accent-600 focus:outline-none dark:border-ink-700 dark:bg-ink-950 dark:text-ink-100 dark:focus:border-accent-300"
          />
          <Button variant="secondary" onClick={addKeyword} className="min-h-[44px] shrink-0">
            Add
          </Button>
        </div>

        {keywordError && (
          <p role="alert" className="text-xs text-status-failed">
            {keywordError}
          </p>
        )}

        {keywords.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink-250 bg-ink-100 px-3 py-1 font-mono text-xs text-ink-800 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100"
              >
                {kw}
                <button
                  type="button"
                  onClick={() => removeKeyword(kw)}
                  aria-label={`Remove ${kw}`}
                  className="text-ink-400 hover:text-ink-900 dark:hover:text-ink-50"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
