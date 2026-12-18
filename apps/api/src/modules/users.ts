import { Router } from 'express';
import { updateProfileSchema } from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { ok, parseOrThrow } from '../lib/http.js';
import { notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { serializeProfile } from './auth.js';

export const usersRouter = Router();

usersRouter.patch(
  '/me/profile',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(updateProfileSchema, req.body);
    const userId = req.user!.id;

    const existing = await prisma.userProfile.findUnique({ where: { userId } });
    if (!existing) throw notFound('Profile not found');

    const updated = await prisma.userProfile.update({
      where: { userId },
      data: {
        fullName: input.fullName ?? undefined,
        gender: input.gender ?? undefined,
        preferredLanguage: input.preferredLanguage ?? undefined,
        addressLine: input.address ?? undefined,
        latitude: input.location?.lat ?? undefined,
        longitude: input.location?.lng ?? undefined,
        avatarUrl: input.avatarUrl ?? undefined,
      },
    });

    await audit({ action: 'user.profile.update', entity: 'UserProfile', entityId: updated.id, actorUserId: userId, actorRole: req.user!.role, req });
    ok(res, serializeProfile(updated));
  }),
);

usersRouter.get(
  '/me/profile',
  requireAuth,
  asHandler(async (req, res) => {
    const profile = await prisma.userProfile.findUnique({ where: { userId: req.user!.id } });
    if (!profile) throw notFound('Profile not found');
    ok(res, serializeProfile(profile));
  }),
);

/** Data-subject deletion (DPDP-style account deletion workflow). */
usersRouter.delete(
  '/me',
  requireAuth,
  asHandler(async (req, res) => {
    const userId = req.user!.id;
    await prisma.$transaction([
      prisma.userSession.updateMany({ where: { userId }, data: { revokedAt: new Date() } }),
      prisma.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          deletedAt: new Date(),
          email: null,
          phone: null,
          passwordHash: null,
        },
      }),
    ]);
    await audit({ action: 'user.delete', entity: 'User', entityId: userId, actorUserId: userId, actorRole: req.user!.role, req });
    ok(res, { deleted: true, retentionNotice: 'Your account is deactivated. Emergency event logs are retained for the configured audit period.' });
  }),
);
