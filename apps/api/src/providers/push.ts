import type { NotificationStatus } from '@medaster/shared-types';
import { env } from '../env.js';
import { logger } from '../lib/logger.js';

export interface PushSendResult {
  /** Provider-accepted message id, when available. */
  providerMessageId: string | null;
  /** NEVER report DELIVERED here — only a provider receipt webhook may. */
  status: Extract<NotificationStatus, 'SENT' | 'SIMULATED' | 'FAILED'>;
  provider: string;
  error?: string;
}

export interface PushProvider {
  readonly name: string;
  readonly configured: boolean;
  send(token: string, title: string, body: string, data?: Record<string, unknown>): Promise<PushSendResult>;
}

export function simulatedPushResult(provider = 'console'): PushSendResult {
  return {
    providerMessageId: null,
    status: 'SIMULATED',
    provider,
  };
}

/** Console provider — safe default. Logs the message; never contacts a network. */
class ConsolePushProvider implements PushProvider {
  readonly name = 'console';
  readonly configured = false;
  async send(token: string, title: string, body: string): Promise<PushSendResult> {
    logger.info('[PUSH:console] Message simulated (not delivered — console provider)', {
      tokenTail: token.slice(-6),
      titleLength: title.length,
      bodyLength: body.length,
    });
    return simulatedPushResult(this.name);
  }
}

/**
 * Expo push provider (Expo's hosted push service). Accepts an Expo push token
 * and returns "ok" once the message is accepted for delivery — never assume it
 * was delivered or read.
 */
class ExpoPushProvider implements PushProvider {
  readonly name = 'expo';
  constructor(private readonly accessToken: string) {}
  get configured() {
    return Boolean(this.accessToken);
  }
  async send(
    token: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<PushSendResult> {
    if (!this.configured) {
      return simulatedPushResult(this.name);
    }
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ to: token, title, body, data }),
      });
      const payload = (await res.json()) as {
        data?: { status?: string; id?: string; message?: string };
        errors?: { message?: string }[];
      };
      if (!res.ok || payload.errors?.length) {
        return {
          providerMessageId: null,
          status: 'FAILED',
          provider: this.name,
          error: payload.errors?.[0]?.message ?? `Expo error ${res.status}`,
        };
      }
      if (payload.data?.status === 'ok') {
        return { providerMessageId: payload.data.id ?? null, status: 'SENT', provider: this.name };
      }
      return {
        providerMessageId: null,
        status: 'FAILED',
        provider: this.name,
        error: payload.data?.message ?? 'Expo push rejected',
      };
    } catch (error) {
      return {
        providerMessageId: null,
        status: 'FAILED',
        provider: this.name,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

function buildProvider(): PushProvider {
  if (env.expoAccessToken) return new ExpoPushProvider(env.expoAccessToken);
  return new ConsolePushProvider();
}

export const pushProvider: PushProvider = buildProvider();
