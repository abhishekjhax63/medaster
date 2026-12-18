import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { eventHub } from '../lib/events.js';
import { smsProvider } from '../providers/sms.js';
import { JOB_NAMES, queue } from '../lib/queue.js';
import { env } from '../env.js';
import { summarizeEmergencyDelivery } from '../lib/emergencyDelivery.js';
import type { NotificationStatus } from '@medaster/shared-types';

/**
 * True when a real gateway is configured and can actually deliver. The demo
 * console provider (or an unconfigured provider) can never deliver — those
 * events are recorded honestly as SIMULATED instead of pretending to send.
 */
export function canDeliverRealSms(): boolean {
  return smsProvider.configured && smsProvider.name !== 'console';
}

/**
 * Dispatch emergency SMS notifications for an event. Each contact gets an
 * independent notification row whose status reflects the provider's actual
 * response — MEDASTER never marks an alert "sent" speculatively.
 *
 * Real emergency SMS is dispatched whenever a live provider is configured,
 * regardless of platform demo mode (the operator explicitly opts in by setting
 * SMS_PROVIDER + SMS_API_KEY). Only the console provider is simulated.
 */
export async function dispatchEmergencyNotifications(eventId: string): Promise<boolean> {
  if (!canDeliverRealSms()) {
    logger.info('Emergency dispatch simulated — no live SMS gateway configured', {
      eventId,
      provider: smsProvider.name,
    });
    await prisma.emergencyNotification.updateMany({
      where: { emergencyEventId: eventId },
      data: { status: 'SIMULATED', providerName: 'simulation' },
    });
    await prisma.emergencyEvent.update({ where: { id: eventId }, data: { status: 'SIMULATED' } });
    return false;
  }

  const notifications = await prisma.emergencyNotification.findMany({
    where: { emergencyEventId: eventId },
  });
  if (notifications.length === 0) return false;

  let anyAccepted = false;

  for (const notification of notifications) {
    const result = await smsProvider.send(notification.recipient, notification.messageBody ?? '');
    anyAccepted = anyAccepted || result.status === 'SENT';

    await prisma.emergencyNotification.update({
      where: { id: notification.id },
      data: {
        status: result.status,
        providerName: result.provider,
        providerMessageId: result.providerMessageId,
        error: result.error ?? null,
        sentAt: result.status === 'SENT' ? new Date() : null,
      },
    });

    logger.info('Emergency notification dispatched', {
      eventId,
      recipientTail: notification.recipient.slice(-4),
      status: result.status,
      provider: result.provider,
    });
  }

  const all = await prisma.emergencyNotification.findMany({ where: { emergencyEventId: eventId } });
  const summary = summarizeEmergencyDelivery(
    all.map((notification) => notification.status as NotificationStatus),
  );

  await prisma.emergencyEvent.update({ where: { id: eventId }, data: { status: summary.eventStatus } });
  eventHub.publish('emergency.updated', { eventId, ...summary });

  // Schedule retries for failures (provider transient errors).
  if (summary.failed > 0 && env.smsProvider !== 'console') {
    await queue.enqueue(JOB_NAMES.RETRY_SMS_DELIVERY, { eventId });
  }

  return anyAccepted;
}

/** Queue handler — retries only notifications still in FAILED state. */
export async function retryFailedNotifications(eventId: string): Promise<void> {
  const failed = await prisma.emergencyNotification.findMany({
    where: { emergencyEventId: eventId, status: 'FAILED', retryCount: { lt: 3 } },
  });
  for (const notification of failed) {
    const result = await smsProvider.send(notification.recipient, notification.messageBody ?? '');
    await prisma.emergencyNotification.update({
      where: { id: notification.id },
      data: {
        status: result.status,
        providerName: result.provider,
        providerMessageId: result.providerMessageId,
        error: result.error ?? null,
        retryCount: { increment: 1 },
        sentAt: result.status === 'SENT' ? new Date() : null,
      },
    });
  }

  const all = await prisma.emergencyNotification.findMany({ where: { emergencyEventId: eventId } });
  const summary = summarizeEmergencyDelivery(
    all.map((notification) => notification.status as NotificationStatus),
  );
  await prisma.emergencyEvent.update({ where: { id: eventId }, data: { status: summary.eventStatus } });
  eventHub.publish('emergency.updated', { eventId, ...summary });
}

export function registerEmergencyJobs() {
  queue.register(JOB_NAMES.RETRY_SMS_DELIVERY, async (job) => {
    const { eventId } = job.data as { eventId: string };
    await retryFailedNotifications(eventId);
  });
}
