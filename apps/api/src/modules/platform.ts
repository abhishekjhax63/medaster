import { Router } from 'express';
import type { PlatformStatus } from '@medaster/shared-types';
import { env, isDemoMode } from '../env.js';
import { asHandler } from '../lib/route.js';
import { ok } from '../lib/http.js';
import { locationProvider } from '../providers/location.js';
import { aiProvider } from '../providers/ai.js';
import { smsProvider } from '../providers/sms.js';
import { storage } from '../providers/storage.js';
import { queue } from '../lib/queue.js';
import { getPlatformIntegrationStatuses } from '../lib/integrationStatus.js';

export const platformRouter = Router();

platformRouter.get(
  '/status',
  asHandler(async (_req, res) => {
    const status: PlatformStatus = {
      mode: env.mode,
      integrations: getPlatformIntegrationStatuses({
        locationConfigured: locationProvider.configured,
        aiConfigured: aiProvider.configured,
        aiProvider: aiProvider.name,
        smsConfigured: smsProvider.configured,
        smsProvider: smsProvider.name,
        redisConfigured: Boolean(env.redisUrl),
      }),
      providers: {
        location: locationProvider.name,
        ai: aiProvider.name,
        sms: smsProvider.name,
        storage: storage.name,
      },
      generatedAt: new Date().toISOString(),
    };
    ok(res, status, { queueDriver: queue.driver, demoMode: isDemoMode });
  }),
);

/** Health probe for load balancers / uptime monitors. */
platformRouter.get('/health', (_req, res) => {
  res.json({ ok: true, data: { status: 'healthy', uptimeSeconds: Math.round(process.uptime()) } });
});
