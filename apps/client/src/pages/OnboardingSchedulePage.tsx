import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { userApi } from '../lib/api';
import { SpinnerIcon } from '../components/icons';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { NewsPreferencesFields } from '../components/NewsPreferencesFields';

const PRESET_HOURS = [
  { hour: 6, label: '06:00', period: 'Early morning' },
  { hour: 8, label: '08:00', period: 'Morning commute' },
  { hour: 12, label: '12:00', period: 'Midday break' },
  { hour: 18, label: '18:00', period: 'Evening wrap' },
];

export function OnboardingSchedulePage() {
  const navigate = useNavigate();
  const [selectedHour, setSelectedHour] = useState(6);
  const [newsSources, setNewsSources] = useState<string[]>([]);
  const [interestKeywords, setInterestKeywords] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await userApi.updateProfile({
        digestTime: selectedHour,
        newsSources,
        interestKeywords,
        isActive: true,
      });
      navigate('/digest/today', { replace: true });
    } catch {
      setError('Could not save your preferences. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 py-4">
      <div>
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent-600 dark:text-accent-300">
          Setup · Schedule &amp; News
        </span>
        <h1 className="mt-2 font-headline text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50">
          Personalize your daily digest
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
          Choose when Updater summarizes your inbox each day (UTC), plus any news outlets and interest
          topics to include. You can adjust this anytime in Settings.
        </p>
      </div>

      <Card variant="outlined" className="space-y-4 p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">
          1. Pick your daily delivery hour
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {PRESET_HOURS.map((preset) => {
            const active = selectedHour === preset.hour;
            return (
              <button
                key={preset.hour}
                type="button"
                onClick={() => setSelectedHour(preset.hour)}
                aria-pressed={active}
                className={`flex min-h-[44px] flex-col items-start rounded border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 ${
                  active
                    ? 'border-accent-600 bg-accent-50 dark:border-accent-300 dark:bg-accent-900/40'
                    : 'border-ink-250 bg-ink-50 hover:bg-ink-100 dark:border-ink-700 dark:bg-ink-950 dark:hover:bg-ink-800'
                }`}
              >
                <span className="font-mono text-sm font-medium text-ink-900 dark:text-ink-50">
                  {preset.label} UTC
                </span>
                <span className="mt-0.5 text-xs text-ink-500 dark:text-ink-300">{preset.period}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label
            htmlFor="custom-hour"
            className="mb-1.5 block text-xs font-medium text-ink-600 dark:text-ink-300"
          >
            Or choose any UTC hour
          </label>
          <select
            id="custom-hour"
            value={selectedHour}
            onChange={(e) => setSelectedHour(Number(e.target.value))}
            className="min-h-[44px] w-full rounded-md border border-ink-250 bg-ink-50 px-3 font-mono text-sm text-ink-900 focus:border-accent-600 focus:outline-none dark:border-ink-700 dark:bg-ink-950 dark:text-ink-100"
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00 UTC
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card variant="outlined" className="space-y-4 p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">
          2. Choose news outlets &amp; interests
        </h2>
        <NewsPreferencesFields
          selectedSources={newsSources}
          onSourcesChange={setNewsSources}
          keywords={interestKeywords}
          onKeywordsChange={setInterestKeywords}
        />
      </Card>

      {error && (
        <p role="alert" className="rounded-md bg-status-failed-bg px-3 py-2 text-xs text-status-failed">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          onClick={handleSave}
          disabled={saving}
          className="min-h-[44px] w-full"
          icon={saving ? <SpinnerIcon className="h-4 w-4 animate-spin" /> : undefined}
        >
          Save &amp; continue
        </Button>
        <button
          type="button"
          onClick={() => navigate('/digest/today', { replace: true })}
          className="min-h-[44px] w-full rounded-md text-xs font-medium text-ink-500 hover:text-ink-900 dark:text-ink-300 dark:hover:text-ink-50"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}
