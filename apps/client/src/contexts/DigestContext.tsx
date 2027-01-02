import type { DigestDto, SSEEvent } from '@repo/shared';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { digestApi, type DigestListParams } from '../lib/api';
import { connectToDigestStream } from '../lib/sse';
import { useAuth } from '../hooks/useAuth';
import { useVoiceAnnouncements } from '../hooks/useVoiceAnnouncements';
import { useNotifications } from '../hooks/useNotifications';
import { DigestContext, type HistoryState, type LiveStatus } from './digest-context';

const HISTORY_PAGE_SIZE = 10;

export function DigestProvider({ children }: { children: ReactNode }) {
  const { token, status: authStatus } = useAuth();
  const voice = useVoiceAnnouncements();
  const push = useNotifications();

  const [today, setToday] = useState<DigestDto | null | undefined>(undefined);
  const [todayError, setTodayError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveStatus, setLiveStatus] = useState<LiveStatus>('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);

  const [history, setHistory] = useState<HistoryState>({
    items: [],
    total: 0,
    skip: 0,
    take: HISTORY_PAGE_SIZE,
    isLoading: false,
    error: null,
  });

  const refreshToday = useCallback(async () => {
    try {
      const digest = await digestApi.getToday();
      setToday(digest);
      setTodayError(null);
      if (digest) {
        setLiveStatus(digest.status === 'processing' ? 'processing' : (digest.status as LiveStatus));
      }
    } catch (err) {
      setTodayError(err instanceof Error ? err.message : 'Failed to load today’s digest.');
    }
  }, []);

  const triggerRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setLiveError(null);
    try {
      await digestApi.refresh();
      // Don't clear isRefreshing here on success — the SSE 'digest.started'
      // event flips liveStatus to 'processing', and the terminal events
      // (completed/failed/no_emails) clear isRefreshing. Clearing it on the
      // POST resolving would race ahead of 'digest.started' arriving.
    } catch (err) {
      setIsRefreshing(false);
      setLiveError(err instanceof Error ? err.message : 'Failed to start digest refresh.');
      throw err;
    }
  }, []);

  // Optimistic: flip the card at once, and flip it back if saving fails.
  const setCardPinned = useCallback(async (digestId: string, url: string, pinned: boolean) => {
    const apply = (value: boolean) =>
      setToday((current) =>
        current?.id === digestId
          ? {
              ...current,
              linksProcessed: current.linksProcessed?.map((link) =>
                link.url === url ? { ...link, pinned: value } : link,
              ),
            }
          : current,
      );

    apply(pinned);
    try {
      await digestApi.pinCard(digestId, url, pinned);
    } catch (err) {
      apply(!pinned);
      throw err;
    }
  }, []);

  const fetchHistory = useCallback(async (params: DigestListParams = {}) => {
    setHistory((prev) => {
      const skip = params.skip ?? prev.skip;
      const take = params.take ?? prev.take;

      digestApi
        .list({ ...params, skip, take })
        .then((result) => {
          setHistory({ items: result.items, total: result.total, skip, take, isLoading: false, error: null });
        })
        .catch((err) => {
          setHistory((current) => ({
            ...current,
            isLoading: false,
            error: err instanceof Error ? err.message : 'Failed to load digest history.',
          }));
        });

      return { ...prev, skip, take, isLoading: true, error: null };
    });
  }, []);

  // Initial fetch of today's digest when authenticated.
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    let cancelled = false;
    digestApi
      .getToday()
      .then((digest) => {
        if (cancelled) return;
        setToday(digest);
        setTodayError(null);
        if (digest) {
          setLiveStatus(digest.status === 'processing' ? 'processing' : (digest.status as LiveStatus));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setTodayError(err instanceof Error ? err.message : 'Failed to load today’s digest.');
      });
    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  // Keep latest voice.speak in a ref so toggling voice never tears down and
  // reconnects the active EventSource SSE stream.
  const voiceSpeakRef = useRef(voice.speak);
  useEffect(() => {
    voiceSpeakRef.current = voice.speak;
  }, [voice.speak]);

  const lastSpokenDigestKeyRef = useRef<string | null>(null);

  // SSE connection with capped exponential backoff reconnect.
  const retryDelayRef = useRef(1000);
  useEffect(() => {
    if (authStatus !== 'authenticated' || !token) return;

    let disconnect: (() => void) | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const handleEvent = (event: SSEEvent) => {
      retryDelayRef.current = 1000;
      switch (event.type) {
        case 'digest.started':
          setLiveStatus('processing');
          setLiveError(null);
          setIsRefreshing(true);
          break;
        case 'digest.no_emails':
          setLiveStatus('no_emails');
          setIsRefreshing(false);
          break;
        case 'digest.completed': {
          setLiveStatus('completed');
          setIsRefreshing(false);
          void refreshToday();
          const spokenKey = event.digest?.updatedAt
            ? `${event.digest.id}:${String(event.digest.updatedAt)}`
            : event.timestamp;
          if (lastSpokenDigestKeyRef.current !== spokenKey) {
            lastSpokenDigestKeyRef.current = spokenKey;
            voiceSpeakRef.current('Your digest is ready.');
          }
          break;
        }
        case 'digest.failed':
          setLiveStatus('failed');
          setIsRefreshing(false);
          setLiveError(event.error ?? 'Digest generation failed.');
          voiceSpeakRef.current('Digest generation failed.');
          break;
      }
    };

    const connect = () => {
      if (cancelled) return;
      disconnect = connectToDigestStream(
        token,
        handleEvent,
        () => {
          setSseConnected(false);
          disconnect?.();
          if (cancelled) return;
          retryTimer = setTimeout(connect, retryDelayRef.current);
          retryDelayRef.current = Math.min(retryDelayRef.current * 2, 30_000);
        },
        () => {
          if (!cancelled) {
            retryDelayRef.current = 1000;
            setSseConnected(true);
          }
        },
      );
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      disconnect?.();
      setSseConnected(false);
    };
  }, [authStatus, token, refreshToday]);

  const value = useMemo(
    () => ({
      today,
      todayError,
      refreshToday,
      triggerRefresh,
      setCardPinned,
      isRefreshing,
      liveStatus,
      liveError,
      sseConnected,
      history,
      fetchHistory,
      voice,
      push,
    }),
    [
      today,
      todayError,
      refreshToday,
      triggerRefresh,
      setCardPinned,
      isRefreshing,
      liveStatus,
      liveError,
      sseConnected,
      history,
      fetchHistory,
      voice,
      push,
    ],
  );

  return <DigestContext.Provider value={value}>{children}</DigestContext.Provider>;
}
