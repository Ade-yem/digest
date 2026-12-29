import { useEffect, useState } from 'react';
import { userApi } from '../lib/api';
import { useTheme } from '../hooks/useTheme';
import { useDigest } from '../hooks/useDigest';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { NewsPreferencesFields } from '../components/NewsPreferencesFields';
import type { UserDto } from '@repo/shared';

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { push, voice } = useDigest();

  const [profile, setProfile] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingNews, setSavingNews] = useState(false);
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [digestTime, setDigestTime] = useState(6);
  const [newsSources, setNewsSources] = useState<string[]>([]);
  const [interestKeywords, setInterestKeywords] = useState<string[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newsMessage, setNewsMessage] = useState<string | null>(null);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await userApi.getProfile();
        setProfile(data);
        setName(data.name || '');
        setIsActive(data.isActive ?? true);
        setDigestTime(data.digestTime ?? 6);
        setNewsSources(data.newsSources ?? []);
        setInterestKeywords(data.interestKeywords ?? []);
      } catch (err) {
        setErrorMessage('Failed to load profile settings.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    void loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const updated = await userApi.updateProfile({
        name: name.trim() || undefined,
        isActive,
        digestTime,
      });
      setProfile(updated);
      setName(updated.name || '');
      setIsActive(updated.isActive ?? true);
      setDigestTime(updated.digestTime ?? 6);
      setSuccessMessage('Schedule saved successfully.');
    } catch (err) {
      setErrorMessage('Failed to save settings.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNews = async () => {
    setSavingNews(true);
    setNewsMessage(null);
    setNewsError(null);
    try {
      const updated = await userApi.updateProfile({
        newsSources,
        interestKeywords,
      });
      setNewsSources(updated.newsSources ?? []);
      setInterestKeywords(updated.interestKeywords ?? []);
      setNewsMessage('News outlets and interest keywords saved.');
    } catch (err) {
      setNewsError('Failed to save news preferences.');
      console.error(err);
    } finally {
      setSavingNews(false);
    }
  };

  const handleClearCache = async () => {
    setCacheMessage(null);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      setCacheMessage('Local offline cache cleared.');
    } catch {
      setCacheMessage('Could not clear browser cache.');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent-600 border-t-transparent" />
      </div>
    );
  }

  const hours = Array.from({ length: 24 }, (_, i) => {
    const suffix = i >= 12 ? 'PM' : 'AM';
    const displayHour = i % 12 === 0 ? 12 : i % 12;
    return {
      value: i,
      label: `${String(i).padStart(2, '0')}:00 UTC (${displayHour} ${suffix})`,
    };
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-ink-250 pb-5 dark:border-ink-700">
        <h1 className="font-headline text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
          Manage your Google account, delivery schedule, news outlets, and voice alerts.
        </p>
      </div>

      {/* Google Account */}
      <Card variant="outlined" className="p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">Google account</h2>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">
          Your inbox email is managed by your Google OAuth credentials.
        </p>
        <div className="mt-3 rounded-md border border-ink-250 bg-ink-50 px-3 py-2 font-mono text-xs text-ink-700 dark:border-ink-700 dark:bg-ink-950 dark:text-ink-200">
          {profile?.email || 'Not available'}
        </div>
      </Card>

      {/* Delivery Schedule */}
      <Card variant="outlined" className="p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">Delivery schedule</h2>
        <form onSubmit={handleSave} className="mt-4 space-y-5">
          {successMessage && (
            <div role="alert" className="rounded-md bg-status-completed-bg px-3 py-2 text-xs text-status-completed">
              {successMessage}
            </div>
          )}

          {errorMessage && (
            <div role="alert" className="rounded-md bg-status-failed-bg px-3 py-2 text-xs text-status-failed">
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="name" className="block text-xs font-medium text-ink-600 dark:text-ink-300">
              Display name
            </label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-md border border-ink-250 bg-ink-50 px-3 py-2 text-sm text-ink-900 focus:border-accent-600 focus:outline-none dark:border-ink-700 dark:bg-ink-950 dark:text-ink-100"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="digestTime" className="block text-xs font-medium text-ink-600 dark:text-ink-300">
              Daily delivery hour (UTC)
            </label>
            <select
              id="digestTime"
              value={digestTime}
              onChange={(e) => setDigestTime(Number(e.target.value))}
              className="w-full rounded-md border border-ink-250 bg-ink-50 px-3 py-2 font-mono text-sm text-ink-900 focus:border-accent-600 focus:outline-none dark:border-ink-700 dark:bg-ink-950 dark:text-ink-100"
            >
              {hours.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between border-t border-ink-250 pt-4 dark:border-ink-700">
            <div>
              <span className="block text-sm font-medium text-ink-900 dark:text-ink-100">
                Daily digest active
              </span>
              <span className="block text-xs text-ink-500 dark:text-ink-300">
                Pause or resume scheduled runs.
              </span>
            </div>
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-accent-600 focus:ring-accent-600"
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save schedule'}
            </Button>
          </div>
        </form>
      </Card>

      {/* News Outlets & Interest Keywords */}
      <Card variant="outlined" className="space-y-4 p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">
          News outlets &amp; interests
        </h2>

        {newsMessage && (
          <div role="alert" className="rounded-md bg-status-completed-bg px-3 py-2 text-xs text-status-completed">
            {newsMessage}
          </div>
        )}
        {newsError && (
          <div role="alert" className="rounded-md bg-status-failed-bg px-3 py-2 text-xs text-status-failed">
            {newsError}
          </div>
        )}

        <NewsPreferencesFields
          selectedSources={newsSources}
          onSourcesChange={setNewsSources}
          keywords={interestKeywords}
          onKeywordsChange={setInterestKeywords}
        />

        <div className="flex justify-end border-t border-ink-250 pt-4 dark:border-ink-700">
          <Button variant="primary" onClick={handleSaveNews} disabled={savingNews}>
            {savingNews ? 'Saving…' : 'Save news preferences'}
          </Button>
        </div>
      </Card>

      {/* Preferences & Local Cache */}
      <Card variant="outlined" className="p-5">
        <h2 className="font-headline text-base font-semibold text-ink-900 dark:text-ink-50">
          Preferences &amp; local cache
        </h2>
        <div className="mt-4 divide-y divide-ink-250 dark:divide-ink-700">
          <div className="flex items-center justify-between py-3">
            <div>
              <span className="block text-sm font-medium text-ink-900 dark:text-ink-100">Appearance</span>
              <span className="block text-xs text-ink-500 dark:text-ink-300">
                Current theme: {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </div>
            <Button variant="secondary" onClick={toggleTheme} className="py-1.5 text-xs">
              Switch to {theme === 'dark' ? 'light' : 'dark'}
            </Button>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <span className="block text-sm font-medium text-ink-900 dark:text-ink-100">Push notifications</span>
              <span className="block text-xs text-ink-500 dark:text-ink-300">
                {!push.supported
                  ? 'Not supported in this browser'
                  : push.enabled
                    ? 'Enabled on this device'
                    : 'Off'}
              </span>
            </div>
            <Button
              variant="secondary"
              onClick={push.toggle}
              disabled={!push.supported || push.permission === 'denied'}
              className="py-1.5 text-xs"
            >
              {push.enabled ? 'Disable' : 'Enable'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <span className="block text-sm font-medium text-ink-900 dark:text-ink-100">Voice announcements</span>
              <span className="block text-xs text-ink-500 dark:text-ink-300">
                {!voice.supported
                  ? 'Not supported in this browser'
                  : voice.enabled
                    ? 'Enabled for live SSE digest updates'
                    : 'Off'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={voice.testVoice}
                disabled={!voice.supported}
                className="py-1.5 text-xs"
              >
                Test voice alert
              </Button>
              <Button
                variant="secondary"
                onClick={voice.toggle}
                disabled={!voice.supported}
                className="py-1.5 text-xs"
              >
                {voice.enabled ? 'Disable' : 'Enable'}
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3">
            <div>
              <span className="block text-sm font-medium text-ink-900 dark:text-ink-100">Local cache</span>
              <span className="block text-xs text-ink-500 dark:text-ink-300">
                {cacheMessage || 'Clear cached PWA assets and offline snapshots.'}
              </span>
            </div>
            <Button
              variant="secondary"
              onClick={handleClearCache}
              className="py-1.5 text-xs text-status-failed hover:bg-status-failed-bg"
            >
              Clear cache
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
