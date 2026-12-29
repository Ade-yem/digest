import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectToDigestStream } from './sse';

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((e: MessageEvent<string>) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  close() {
    this.closed = true;
  }
}

describe('connectToDigestStream', () => {
  const originalEventSource = globalThis.EventSource;

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });

  afterEach(() => {
    vi.stubGlobal('EventSource', originalEventSource);
  });

  it('calls onOpen only when EventSource opens, filters ping events, and forwards real events', () => {
    const onMessage = vi.fn();
    const onError = vi.fn();
    const onOpen = vi.fn();

    const disconnect = connectToDigestStream('tok-123', onMessage, onError, onOpen);
    const es = FakeEventSource.instances[0];
    expect(es.url).toContain('/events/stream?token=tok-123');
    expect(onOpen).not.toHaveBeenCalled();

    es.onopen?.();
    expect(onOpen).toHaveBeenCalledTimes(1);

    es.onmessage?.({
      data: JSON.stringify({ type: 'ping', userId: 'u1', timestamp: '2026-12-29T00:00:00Z' }),
    } as MessageEvent<string>);
    expect(onMessage).not.toHaveBeenCalled();

    es.onmessage?.({
      data: 'not-json',
    } as MessageEvent<string>);
    expect(onMessage).not.toHaveBeenCalled();

    const completedEvent = {
      type: 'digest.completed',
      userId: 'u1',
      timestamp: '2026-12-29T00:00:01Z',
    };
    es.onmessage?.({ data: JSON.stringify(completedEvent) } as MessageEvent<string>);
    expect(onMessage).toHaveBeenCalledWith(completedEvent);

    es.onerror?.();
    expect(onError).toHaveBeenCalledTimes(1);

    disconnect();
    expect(es.closed).toBe(true);
  });
});
