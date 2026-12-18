import type { Response } from 'express';
import { logger } from './logger.js';

export interface MedaStreamEvent {
  type:
    | 'connected'
    | 'bed.updated'
    | 'emergency.created'
    | 'emergency.updated'
    | 'blood.request.updated'
    | 'inventory.updated'
    | 'notification.created'
    | 'heartbeat';
  payload: unknown;
  at: string;
}

type Listener = (event: MedaStreamEvent) => void;

/**
 * In-process publish/subscribe hub backing the Server-Sent Events endpoint.
 * Works for a single API instance; for multi-instance production, swap the
 * transport for Redis pub/sub (documented in infrastructure/ ).
 */
class EventHub {
  private readonly listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  publish(type: MedaStreamEvent['type'], payload: unknown): void {
    const event: MedaStreamEvent = { type, payload, at: new Date().toISOString() };
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        logger.warn('Stream listener failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  get subscriberCount(): number {
    return this.listeners.size;
  }
}

export const eventHub = new EventHub();

/** Attach an SSE client to the hub. Returns a cleanup function. */
export function attachSseClient(res: Response): () => void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`retry: 5000\n\n`);

  const send = (event: MedaStreamEvent) => {
    res.write(`event: ${event.type}\n`);
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  send({ type: 'connected', payload: { ok: true }, at: new Date().toISOString() });

  const unsubscribe = eventHub.subscribe(send);
  const heartbeat = setInterval(() => {
    send({ type: 'heartbeat', payload: { t: Date.now() }, at: new Date().toISOString() });
  }, 25_000);

  return () => {
    clearInterval(heartbeat);
    unsubscribe();
  };
}
