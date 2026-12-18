import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { pushProvider } from '../providers/push.js';
import { smsProvider } from '../providers/sms.js';
import type { NotificationChannel, NotificationStatus } from '@medaster/shared-types';

export interface NotifyUserInput {
  userId: string;
  title: string;
  body: string;
  channel?: NotificationChannel;
  data?: Record<string, unknown>;
  /** Expo push token for the recipient's device, when the caller has one. */
  pushToken?: string;
  /** Recipient phone for SMS; falls back to the user's stored phone. */
  phone?: string;
}

export interface NotifyUserResult {
  id: string;
  channel: string;
  status: string;
  providerMessageId: string | null;
}

/**
 * Single place to create a user notification.
 *
 * Always writes an in-app row. For PUSH and SMS channels, delivery is attempted
 * through the configured provider and the provider's real response recorded —
 * MEDASTER never marks a message DELIVERED without provider confirmation, and a
 * simulated console provider is recorded as SIMULATED, never SENT.
 */
export async function notifyUser(input: NotifyUserInput): Promise<NotifyUserResult> {
  const channel = input.channel ?? 'IN_APP';

  const created = await prisma.notification.create({
    data: {
      userId: input.userId,
      title: input.title,
      body: input.body,
      channel,
      // In-app notifications are delivered by virtue of the row existing.
      status: channel === 'IN_APP' ? 'DELIVERED' : 'PENDING',
      dataJson: input.data ? JSON.stringify(input.data) : null,
    },
  });

  if (channel === 'PUSH') return deliverPush(created.id, input);
  if (channel === 'SMS') return deliverSms(created.id, input);

  return { id: created.id, channel, status: created.status, providerMessageId: null };
}

async function deliverPush(
  notificationId: string,
  input: NotifyUserInput,
): Promise<NotifyUserResult> {
  if (!pushProvider.configured || !input.pushToken) {
    // No provider/token — leave the row PENDING rather than claim a delivery.
    return { id: notificationId, channel: 'PUSH', status: 'PENDING', providerMessageId: null };
  }

  const result = await pushProvider.send(input.pushToken, input.title, input.body, input.data);
  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: {
      status: result.status as NotificationStatus,
      dataJson: JSON.stringify({
        ...(input.data ?? {}),
        provider: result.provider,
        providerMessageId: result.providerMessageId,
      }),
    },
  });

  logger.info('Push notification dispatched', {
    notificationId: updated.id,
    status: updated.status,
    provider: result.provider,
  });

  return { id: updated.id, channel: 'PUSH', status: updated.status, providerMessageId: result.providerMessageId };
}

async function deliverSms(
  notificationId: string,
  input: NotifyUserInput,
): Promise<NotifyUserResult> {
  const phone =
    input.phone ??
    (await prisma.user.findUnique({ where: { id: input.userId }, select: { phone: true } }))?.phone ??
    null;

  if (!phone) {
    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: {
        status: 'FAILED',
        dataJson: JSON.stringify({ ...(input.data ?? {}), error: 'No phone number on account' }),
      },
    });
    logger.warn('SMS notification not sent — no phone number on account', { notificationId });
    return { id: updated.id, channel: 'SMS', status: updated.status, providerMessageId: null };
  }

  const result = await smsProvider.send(phone, input.body);
  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: {
      status: result.status as NotificationStatus,
      dataJson: JSON.stringify({
        ...(input.data ?? {}),
        provider: result.provider,
        providerMessageId: result.providerMessageId,
        ...(result.error ? { error: result.error } : {}),
      }),
    },
  });

  logger.info('SMS notification dispatched', {
    notificationId: updated.id,
    status: updated.status,
    provider: result.provider,
  });

  return { id: updated.id, channel: 'SMS', status: updated.status, providerMessageId: result.providerMessageId };
}
