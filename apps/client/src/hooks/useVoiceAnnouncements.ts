import { useCallback, useState } from 'react';

const STORAGE_KEY = 'voice-announcements-enabled';

function getInitialEnabled(): boolean {
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

function enqueueUtterance(text: string, opts?: { silent?: boolean }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;

  if (synth.speaking || synth.pending) {
    synth.cancel();
  }

  // Defer by one macrotask to avoid Chromium dropping utterances spoken
  // synchronously right after cancel().
  setTimeout(() => {
    const utterance = new SpeechSynthesisUtterance(text);
    if (opts?.silent) {
      utterance.volume = 0;
    }
    synth.speak(utterance);
  }, 0);
}

export function useVoiceAnnouncements() {
  const [enabled, setEnabledState] = useState<boolean>(getInitialEnabled);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const setEnabled = useCallback((next: boolean) => {
    localStorage.setItem(STORAGE_KEY, String(next));
    setEnabledState(next);
  }, []);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    // Prime speechSynthesis within the user gesture so subsequent async
    // SSE-triggered announcements are permitted by browser autoplay policies.
    if (next && supported) {
      enqueueUtterance(' ', { silent: true });
    }
  }, [enabled, setEnabled, supported]);

  const speak = useCallback(
    (text: string) => {
      if (!enabled || !supported) return;
      enqueueUtterance(text);
    },
    [enabled, supported],
  );

  const testVoice = useCallback(() => {
    if (!supported) return;
    enqueueUtterance('Voice alerts are working. Your digest is ready.');
  }, [supported]);

  return { enabled, toggle, supported, speak, testVoice };
}
