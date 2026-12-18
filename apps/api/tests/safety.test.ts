import { describe, expect, it } from 'vitest';
import { detectEmergency } from '../src/providers/ai.js';
import { summarizeEmergencyDelivery } from '../src/lib/emergencyDelivery.js';
import { getPlatformIntegrationStatuses } from '../src/lib/integrationStatus.js';
import { distanceMeters, stockStatusFromUnits } from '../src/lib/geo.js';
import { resolveStoragePath } from '../src/lib/storagePath.js';
import { simulatedSmsResult } from '../src/providers/sms.js';
import { simulatedPushResult } from '../src/providers/push.js';
import { passwordResetConfirmSchema, passwordResetRequestSchema } from '@medaster/validation';

describe('emergency delivery status', () => {
  it('returns a simulation result for the console provider', () => {
    expect(simulatedSmsResult()).toEqual({
      providerMessageId: null,
      status: 'SIMULATED',
      provider: 'console',
    });
  });

  it('never counts simulated SMS as sent or dispatched', () => {
    expect(summarizeEmergencyDelivery(['SIMULATED', 'SIMULATED'])).toEqual({
      eventStatus: 'SIMULATED',
      sent: 0,
      simulated: 2,
      failed: 0,
      total: 2,
    });
  });

  it('marks provider-accepted messages as dispatched', () => {
    expect(summarizeEmergencyDelivery(['SENT', 'DELIVERED']).eventStatus).toBe('DISPATCHED');
  });

  it('reports partial delivery only when a real provider accepted a message', () => {
    expect(summarizeEmergencyDelivery(['SENT', 'FAILED']).eventStatus).toBe('PARTIALLY_DELIVERED');
    expect(summarizeEmergencyDelivery(['SIMULATED', 'FAILED']).eventStatus).toBe('FAILED');
  });

  it('keeps all-failed notifications failed', () => {
    expect(summarizeEmergencyDelivery(['FAILED', 'FAILED']).eventStatus).toBe('FAILED');
  });
});

describe('integration status disclosure', () => {
  it('does not present console SMS, push, local storage, or mock AI as connected', () => {
    const status = getPlatformIntegrationStatuses({
      locationConfigured: true,
      aiConfigured: true,
      aiProvider: 'mock',
      smsConfigured: false,
      smsProvider: 'console',
      redisConfigured: false,
    });

    expect(status).toMatchObject({
      location: 'CONNECTED',
      ai: 'DEGRADED',
      sms: 'DEGRADED',
      push: 'NOT_CONNECTED',
      storage: 'DEGRADED',
      redis: 'NOT_CONNECTED',
    });
  });
});

describe('safety and location helpers', () => {
  it('recognizes emergency red flags', () => {
    expect(detectEmergency('I have crushing chest pain')).toBe(true);
    expect(detectEmergency('How can I improve my sleep?')).toBe(false);
  });

  it('calculates nearby distances and subtracts reserved inventory', () => {
    expect(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeGreaterThan(110_000);
    expect(stockStatusFromUnits(8, 6)).toBe('CRITICAL');
    expect(stockStatusFromUnits(0, 0)).toBe('OUT_OF_STOCK');
  });

  it('rejects storage traversal, including sibling paths sharing the root prefix', () => {
    expect(resolveStoragePath('/tmp/meda-storage', 'user/document.pdf')).toBe(
      '/tmp/meda-storage/user/document.pdf',
    );
    expect(() =>
      resolveStoragePath('/tmp/meda-storage', '../meda-storage-escape/secret.txt'),
    ).toThrow('Invalid storage key');
  });
});

describe('push notification honesty', () => {
  it('never reports a simulated push as sent or delivered', () => {
    const result = simulatedPushResult();
    expect(result.status).toBe('SIMULATED');
    expect(result.status).not.toBe('DELIVERED');
    expect(result.status).not.toBe('SENT');
    expect(result.providerMessageId).toBeNull();
  });
});

describe('password reset validation', () => {
  it('accepts a valid reset request', () => {
    expect(passwordResetRequestSchema.safeParse({ identifier: 'user@example.com' }).success).toBe(true);
  });

  it('rejects short passwords and malformed codes', () => {
    const shortPassword = passwordResetConfirmSchema.safeParse({
      identifier: 'user@example.com',
      code: '123456',
      newPassword: 'short',
    });
    expect(shortPassword.success).toBe(false);

    const badCode = passwordResetConfirmSchema.safeParse({
      identifier: 'user@example.com',
      code: 'abc',
      newPassword: 'longenough1',
    });
    expect(badCode.success).toBe(false);
  });
});
