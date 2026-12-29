import { SseService } from './sse.service';

describe('SseService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('filters events by userId and emits ping heartbeats every 25s', () => {
    const service = new SseService();
    const received: Array<{ type: string; userId: string }> = [];

    const sub = service.subscribe('user-a').subscribe((msg) => {
      received.push(msg.data as { type: string; userId: string });
    });

    service.broadcast('user-b', {
      type: 'digest.completed',
      userId: 'user-b',
      timestamp: new Date().toISOString(),
    });
    service.broadcast('user-a', {
      type: 'digest.started',
      userId: 'user-a',
      timestamp: new Date().toISOString(),
    });

    jest.advanceTimersByTime(25_000);

    sub.unsubscribe();

    expect(received.map((e) => e.type)).toEqual(['digest.started', 'ping']);
  });
});
