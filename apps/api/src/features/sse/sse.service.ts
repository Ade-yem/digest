import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject, interval, merge } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import type { SSEEvent } from '@repo/shared';

const HEARTBEAT_INTERVAL_MS = 25_000;

@Injectable()
export class SseService {
  private readonly sseSubject = new Subject<{
    userId: string;
    event: SSEEvent;
  }>();

  /**
   * Broadcasts a digest event to subscribed clients.
   * Event includes userId, so only the intended recipient receives it.
   */
  broadcast(userId: string, event: SSEEvent): void {
    this.sseSubject.next({ userId, event });
  }

  /**
   * Subscribes a client to real-time digest events with periodic keepalive pings
   * so proxies and Render do not drop idle connections prematurely.
   */
  subscribe(userId: string): Observable<MessageEvent> {
    const events$ = this.sseSubject.asObservable().pipe(
      filter((data) => data.userId === userId),
      map((data) => ({ data: data.event })),
    );

    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(
      map(() => ({
        data: {
          type: 'ping' as const,
          userId,
          timestamp: new Date().toISOString(),
        },
      })),
    );

    return merge(events$, heartbeat$);
  }
}
