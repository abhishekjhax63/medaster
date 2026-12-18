import type { NotificationStatus } from '@medaster/shared-types';
import { env } from '../env.js';
import { logger } from '../lib/logger.js';

export interface SmsSendResult {
  /** Provider-accepted message id, when available. */
  providerMessageId: string | null;
  /** NEVER report DELIVERED here — only the provider's delivery webhook may. */
  status: Extract<NotificationStatus, 'SENT' | 'SIMULATED' | 'FAILED'>;
  provider: string;
  error?: string;
}

export interface SmsProvider {
  readonly name: string;
  readonly configured: boolean;
  send(to: string, message: string): Promise<SmsSendResult>;
}

export function simulatedSmsResult(provider = 'console'): SmsSendResult {
  return {
    providerMessageId: null,
    status: 'SIMULATED',
    provider,
  };
}

/** Console provider — safe default. Logs the message; never contacts a network. */
class ConsoleSmsProvider implements SmsProvider {
  readonly name = 'console';
  readonly configured = false;
  async send(to: string, message: string): Promise<SmsSendResult> {
    logger.info('[SMS:console] Message simulated (not delivered — console provider)', {
      sender: env.smsSenderId,
      recipientTail: to.slice(-4),
      messageLength: message.length,
    });
    return simulatedSmsResult(this.name);
  }
}

class TwilioSmsProvider implements SmsProvider {
  readonly name = 'twilio';
  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly fromNumber: string,
  ) {}
  get configured() {
    return Boolean(this.accountSid && this.authToken && this.fromNumber);
  }
  async send(to: string, message: string): Promise<SmsSendResult> {
    if (!this.configured) {
      return { providerMessageId: null, status: 'FAILED', provider: this.name, error: 'Twilio not configured' };
    }
    const body = new URLSearchParams({ To: to, From: this.fromNumber, Body: message });
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });
      const data = (await res.json()) as { sid?: string; status?: string; message?: string; code?: number };
      if (!res.ok) {
        return {
          providerMessageId: null,
          status: 'FAILED',
          provider: this.name,
          error: data.message ?? `Twilio error ${res.status}`,
        };
      }
      // Twilio's initial status is "queued"/"accepted" — never assume delivered.
      return { providerMessageId: data.sid ?? null, status: 'SENT', provider: this.name };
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

class Msg91SmsProvider implements SmsProvider {
  readonly name = 'msg91';
  constructor(
    private readonly authKey: string,
    private readonly senderId: string,
    private readonly templateId: string,
  ) {}
  get configured() {
    return Boolean(this.authKey);
  }
  async send(to: string, message: string): Promise<SmsSendResult> {
    if (!this.configured) {
      return { providerMessageId: null, status: 'FAILED', provider: this.name, error: 'MSG91 not configured' };
    }
    const mobile = to.replace(/^\+/, '');
    try {
      // Flow API (template-based) preferred for DLT compliance in India.
      const endpoint = this.templateId
        ? 'https://api.msg91.com/api/v5/flow/'
        : 'https://api.msg91.com/api/v2/sendsms';
      const payload = this.templateId
        ? { template_id: this.templateId, short_url: '0', recipients: [{ mobiles: mobile, MESSAGE: message }] }
        : {
            sender: this.senderId,
            route: '4',
            country: '91',
            sms: [{ message, to: [mobile] }],
          };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { authkey: this.authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { type?: string; message?: string | { id?: string } };
      if (!res.ok || data.type === 'error') {
        return {
          providerMessageId: null,
          status: 'FAILED',
          provider: this.name,
          error: typeof data.message === 'string' ? data.message : 'MSG91 error',
        };
      }
      return {
        providerMessageId: typeof data.message === 'object' ? data.message?.id ?? null : null,
        status: 'SENT',
        provider: this.name,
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

/** Translate Fast2SMS status codes into clear, actionable operator messages. */
function fast2smsErrorMessage(statusCode: number | undefined, fallback: string | undefined, httpStatus: number): string {
  if (statusCode === 999) {
    return 'Fast2SMS account setup incomplete — complete a single recharge of ₹100 or more to unlock the API route, then retry.';
  }
  if (statusCode === 412) {
    return 'Fast2SMS rejected the message — the sender id or message template is not DLT-approved for this account.';
  }
  if (statusCode === 996) return 'Fast2SMS rejected the request — invalid API key.';
  if (statusCode === 997) return 'Fast2SMS rejected the request — the number is blacklisted/on DND or otherwise invalid.';
  if (statusCode === 995) return 'Fast2SMS rejected the request — too many requests for this number in a short window.';
  return fallback ?? `Fast2SMS error ${httpStatus}${statusCode ? ` (code ${statusCode})` : ''}`;
}

class Fast2SmsProvider implements SmsProvider {
  readonly name = 'fast2sms';
  constructor(private readonly apiKey: string, private readonly senderId: string) {}
  get configured() {
    return Boolean(this.apiKey);
  }

  async send(to: string, message: string): Promise<SmsSendResult> {
    if (!this.configured) {
      return { providerMessageId: null, status: 'FAILED', provider: this.name, error: 'Fast2SMS not configured' };
    }
    // Fast2SMS expects 10-digit Indian mobile numbers without the +91 prefix.
    // Strip +91 / 0091 country code only when present (12-digit form), never
    // a leading "91" that belongs to a valid 10-digit subscriber number.
    let mobile = to.replace(/\s/g, '');
    if (mobile.startsWith('+91')) mobile = mobile.slice(3);
    else if (mobile.startsWith('0091')) mobile = mobile.slice(4);
    else if (/^91\d{10}$/.test(mobile)) mobile = mobile.slice(2);
    mobile = mobile.replace(/\D/g, '');
    if (!/^\d{10}$/.test(mobile)) {
      return {
        providerMessageId: null,
        status: 'FAILED',
        provider: this.name,
        error: `Invalid recipient: must be a 10-digit Indian mobile number (got ${to})`,
      };
    }
    const params = new URLSearchParams({
      route: 'q',
      sender_id: this.senderId || 'FSTSMS',
      message,
      numbers: mobile,
      language: 'english',
    });
    try {
      const res = await fetch(`https://www.fast2sms.com/dev/bulkV2?${params}`, {
        method: 'GET',
        headers: { Authorization: this.apiKey },
      });
      const data = (await res.json()) as {
        return?: boolean;
        request_id?: string;
        message?: string | string[];
        status_code?: number;
      };
      const providerMessage = Array.isArray(data.message) ? data.message.join('; ') : data.message;
      // Log the gateway's raw verdict so an operator can see the true reason a
      // message did or did not leave Fast2SMS (DLT, balance, sender-id, …).
      logger.info('[SMS:fast2sms] gateway response', {
        httpStatus: res.status,
        accepted: data.return,
        requestId: data.request_id ?? null,
        statusCode: data.status_code ?? null,
        message: providerMessage ?? null,
      });
      if (!res.ok || data.return === false) {
        return {
          providerMessageId: null,
          status: 'FAILED',
          provider: this.name,
          error: fast2smsErrorMessage(data.status_code, providerMessage, res.status),
        };
      }
      // Fast2SMS returns "return": true when accepted for delivery — status SENT,
      // not DELIVERED (confirmed only via the delivery webhook).
      return {
        providerMessageId: data.request_id ?? null,
        status: 'SENT',
        provider: this.name,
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

function buildProvider(): SmsProvider {
  switch (env.smsProvider) {
    case 'twilio':
      return new TwilioSmsProvider(env.twilioAccountSid, env.smsApiKey, env.twilioFromNumber);
    case 'msg91':
      return new Msg91SmsProvider(env.msg91AuthKey || env.smsApiKey, env.smsSenderId, env.msg91TemplateId);
    case 'fast2sms':
      return new Fast2SmsProvider(env.smsApiKey, env.smsSenderId);
    default:
      return new ConsoleSmsProvider();
  }
}

export const smsProvider: SmsProvider = buildProvider();

/** Build the standard MEDASTER emergency alert body. */
export function buildEmergencyMessage(params: {
  userName: string;
  userPhone: string;
  address: string | null;
  mapLink: string | null;
  customMessage?: string | null;
  isTest?: boolean;
}): string {
  const prefix = params.isTest ? '[MEDASTER TEST] ' : '';
  const location = params.address ?? 'Location unavailable — see map link';
  const link = params.mapLink ? ` View location: ${params.mapLink}.` : '';
  const base =
    params.customMessage && params.customMessage.trim().length > 0
      ? params.customMessage.trim()
      : `EMERGENCY ALERT: An emergency may have occurred involving ${params.userName}.`;
  return `${prefix}${base} Last known location: ${location}.${link} Contact: ${params.userName} (${params.userPhone}). Please contact them immediately.`;
}
