import { createApp } from './app.js';
import { env } from './env.js';
import { logger } from './lib/logger.js';
import { disconnectPrisma, prisma } from './lib/prisma.js';
import { queue } from './lib/queue.js';
import { canDeliverRealSms, registerEmergencyJobs } from './services/emergencyDispatch.js';
import { locationProvider } from './providers/location.js';
import { aiProvider } from './providers/ai.js';
import { smsProvider } from './providers/sms.js';

async function bootstrap() {
  const app = createApp();

  // Verify database connectivity early so misconfiguration fails loudly.
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    logger.error('Database connection failed. Run `npm run db:setup` first.', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }

  registerEmergencyJobs();
  await queue.start();

  const server = app.listen(env.port, () => {
    logger.info('MEDASTER API started', {
      port: env.port,
      mode: env.mode,
      location: locationProvider.name,
      locationConfigured: locationProvider.configured,
      ai: aiProvider.name,
      sms: smsProvider.name,
      queue: queue.driver,
      redis: env.redisUrl ? 'configured' : 'not-configured (in-process queue)',
    });
    if (env.mode === 'demo') {
      logger.warn(
        canDeliverRealSms()
          ? `Running in DEMO MODE — sample data is clearly labelled, but Emergency SOS alerts DO send real SMS through the configured "${smsProvider.name}" gateway.`
          : 'Running in DEMO MODE — sample data is clearly labelled and Emergency SOS alerts are simulated because no live SMS gateway is configured.',
      );
    }
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down MEDASTER API', { signal });
    server.close(() => logger.info('HTTP server closed'));
    await queue.stop();
    await disconnectPrisma();
    setTimeout(() => process.exit(0), 300);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason: String(reason) });
  });
}

void bootstrap();
