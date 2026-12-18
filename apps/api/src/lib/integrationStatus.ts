import type { IntegrationStatus } from '@medaster/shared-types';

export interface IntegrationStatusInput {
  locationConfigured: boolean;
  aiConfigured: boolean;
  aiProvider: string;
  smsConfigured: boolean;
  smsProvider: string;
  redisConfigured: boolean;
}

export interface PlatformIntegrationStatuses {
  location: IntegrationStatus;
  ai: IntegrationStatus;
  sms: IntegrationStatus;
  push: IntegrationStatus;
  storage: IntegrationStatus;
  redis: IntegrationStatus;
}

/**
 * These values describe configured capability, not a live provider health
 * probe. Push delivery and remote object storage are not implemented yet.
 */
export function getPlatformIntegrationStatuses(
  input: IntegrationStatusInput,
): PlatformIntegrationStatuses {
  return {
    location: input.locationConfigured ? 'CONNECTED' : 'NOT_CONNECTED',
    ai: input.aiProvider !== 'mock' && input.aiConfigured ? 'CONNECTED' : 'DEGRADED',
    sms:
      input.smsProvider !== 'console' && input.smsConfigured
        ? 'CONNECTED'
        : input.smsProvider === 'console'
          ? 'DEGRADED'
          : 'NOT_CONNECTED',
    push: 'NOT_CONNECTED',
    storage: 'DEGRADED',
    redis: input.redisConfigured ? 'DEGRADED' : 'NOT_CONNECTED',
  };
}
