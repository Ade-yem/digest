import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVoiceAnnouncements } from './useVoiceAnnouncements';

describe('useVoiceAnnouncements', () => {
  const speakMock = vi.fn();
  const cancelMock = vi.fn();
  const mockSynth = {
    speaking: false,
    pending: false,
    speak: speakMock,
    cancel: cancelMock,
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    speakMock.mockClear();
    cancelMock.mockClear();
    mockSynth.speaking = false;
    mockSynth.pending = false;
    vi.stubGlobal('speechSynthesis', mockSynth);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        volume = 1;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('defaults to disabled and primes speechSynthesis when toggled on', () => {
    const { result } = renderHook(() => useVoiceAnnouncements());
    expect(result.current.supported).toBe(true);
    expect(result.current.enabled).toBe(false);

    act(() => {
      result.current.speak('Should not speak');
    });
    vi.runAllTimers();
    expect(speakMock).not.toHaveBeenCalled();

    act(() => {
      result.current.toggle();
    });
    expect(result.current.enabled).toBe(true);
    expect(localStorage.getItem('voice-announcements-enabled')).toBe('true');

    vi.runAllTimers();
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect((speakMock.mock.calls[0][0] as { volume: number }).volume).toBe(0);
  });

  it('cancels only when speaking/pending and defers speak by a macrotask', () => {
    localStorage.setItem('voice-announcements-enabled', 'true');
    mockSynth.speaking = true;

    const { result } = renderHook(() => useVoiceAnnouncements());
    act(() => {
      result.current.speak('Your digest is ready.');
    });

    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect((speakMock.mock.calls[0][0] as { text: string }).text).toBe('Your digest is ready.');
  });

  it('plays test voice alert message via testVoice()', () => {
    const { result } = renderHook(() => useVoiceAnnouncements());
    act(() => {
      result.current.testVoice();
    });
    vi.runAllTimers();
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect((speakMock.mock.calls[0][0] as { text: string }).text).toContain(
      'Voice alerts are working',
    );
  });
});
