import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { ok, parseOrThrow } from '../lib/http.js';
import { notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

notificationsRouter.get(
  '/',
  requireAuth,
  asHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    ok(res, notifications, { unread: notifications.filter((n) => !n.isRead).length });
  }),
);

notificationsRouter.patch(
  '/:id/read',
  requireAuth,
  asHandler(async (req, res) => {
    parseOrThrow(z.object({}).passthrough(), req.body);
    const notification = await prisma.notification.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!notification) throw notFound('Notification not found');
    const updated = await prisma.notification.update({ where: { id: notification.id }, data: { isRead: true } });
    ok(res, updated);
  }),
);

notificationsRouter.patch(
  '/read-all',
  requireAuth,
  asHandler(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } });
    ok(res, { ok: true });
  }),
);
