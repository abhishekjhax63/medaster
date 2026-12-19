import { Router } from 'express';
import type { Response } from 'express';
import type { AuthResponse, User, UserProfile } from '@medaster/shared-types';
import {
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  registerSchema,
} from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, parseOrThrow } from '../lib/http.js';
import { conflict, forbidden, notFound, serviceUnavailable, unauthorized } from '../lib/errors.js';
import {
  comparePassword,
  DEMO_PATIENT_EMAIL,
  generateOtp,
  hashPassword,
  newTokenId,
  sha256,
  signAccessToken,
} from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { env, isDemoMode } from '../env.js';
import { logger } from '../lib/logger.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { smsProvider } from '../providers/sms.js';
import { notifyUser } from '../services/notificationService.js';
import { otpMessage, passwordChangedMessage, passwordResetMessage } from '../lib/smsTemplates.js';

export const authRouter = Router();

type DbUser = Awaited<ReturnType<typeof prisma.user.findUnique>>;

export function serializeUser(user: NonNullable<DbUser>): User {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    role: user.role as User['role'],
    isActive: user.isActive,
    isPhoneVerified: user.isPhoneVerified,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function serializeProfile(
  profile: Awaited<ReturnType<typeof prisma.userProfile.findUnique>>,
): UserProfile | null {
  if (!profile) return null;
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.fullName,
    dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.toISOString() : null,
    gender: (profile.gender as UserProfile['gender']) ?? null,
    avatarUrl: profile.avatarUrl,
    address: profile.addressLine
      ? {
          formatted: [profile.addressLine, profile.city, profile.state, profile.postcode]
            .filter(Boolean)
            .join(', '),
          line1: profile.addressLine ?? undefined,
          city: profile.city ?? undefined,
          state: profile.state ?? undefined,
          postcode: profile.postcode ?? undefined,
          country: profile.country ?? undefined,
        }
      : null,
    location:
      profile.latitude !== null && profile.longitude !== null
        ? { lat: profile.latitude, lng: profile.longitude }
        : null,
    preferredLanguage: (profile.preferredLanguage as UserProfile['preferredLanguage']) ?? 'en',
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

async function issueSession(
  user: NonNullable<DbUser>,
  res: Response,
  req: { headers: Record<string, unknown>; ip?: string },
): Promise<AuthResponse> {
  const tokenId = newTokenId();
  const { token, expiresAt } = signAccessToken({ sub: user.id, role: user.role as User['role'], sid: tokenId });

  await prisma.userSession.create({
    data: {
      userId: user.id,
      tokenId,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
      ipAddress: req.ip ?? null,
      expiresAt,
    },
  });

  const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  res.setHeader('X-Session-Expires-At', expiresAt.toISOString());
  return { accessToken: token, expiresAt: expiresAt.toISOString(), user: serializeUser(user), profile: serializeProfile(profile) };
}

authRouter.post(
  '/register',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(registerSchema, req.body);

    if (input.email) {
      const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
      if (existing) throw conflict('An account with this email already exists.');
    }
    if (input.phone) {
      const existing = await prisma.user.findUnique({ where: { phone: input.phone } });
      if (existing) throw conflict('An account with this phone number already exists.');
    }

    const passwordHash = input.password ? await hashPassword(input.password) : null;
    const user = await prisma.user.create({
      data: {
        email: input.email?.toLowerCase() ?? null,
        phone: input.phone ?? null,
        passwordHash,
        role: input.role ?? 'PATIENT',
        profile: {
          create: {
            fullName: input.fullName,
            preferredLanguage: 'en',
          },
        },
      },
    });

    await audit({ action: 'auth.register', entity: 'User', entityId: user.id, actorUserId: user.id, actorRole: user.role as User['role'], req });
    const session = await issueSession(user, res, req);
    created(res, session);
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(loginSchema, req.body);
    const identifier = input.identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
    });
    if (!user || !user.passwordHash) throw unauthorized('Invalid credentials.');
    if (!user.isActive || user.deletedAt) throw unauthorized('This account is not active.');

    const valid = await comparePassword(input.password, user.passwordHash);
    if (!valid) throw unauthorized('Invalid credentials.');

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const session = await issueSession(user, res, req);
    await audit({ action: 'auth.login', entity: 'User', entityId: user.id, actorUserId: user.id, actorRole: user.role as User['role'], req });
    ok(res, session);
  }),
);

/**
 * One-click Hackathon Demo Login.
 *
 * Authenticates the isolated, clearly-labelled demo patient so a judge can
 * enter MEDASTER without typing an email, password or OTP. This is NOT a
 * production bypass: it only works when the platform runs in demo mode
 * (MEDASTER_MODE=demo), it never creates or mutates a real account, it issues
 * a normal revocable session, and every demo account is barred from real-world
 * side effects (see `isDemoAccount` guards). The demo patient only ever sees
 * its own synthetic record.
 */
authRouter.post(
  '/demo',
  authLimiter,
  asHandler(async (req, res) => {
    if (!isDemoMode) {
      throw forbidden(
        'Hackathon Demo Login is disabled on this deployment. Set MEDASTER_MODE=demo to enable it.',
      );
    }

    const user = await prisma.user.findUnique({ where: { email: DEMO_PATIENT_EMAIL } });
    if (!user || !user.isActive || user.deletedAt) {
      throw serviceUnavailable(
        'The demo environment has not been provisioned yet. Run the MEDASTER seed (npm run db:seed) to enable Hackathon Demo Login.',
      );
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const session = await issueSession(user, res, req);
    await audit({
      action: 'auth.demo.login',
      entity: 'User',
      entityId: user.id,
      actorUserId: user.id,
      actorRole: user.role as User['role'],
      metadata: { demo: true },
      req,
    });
    ok(res, session, { demoMode: true });
  }),
);

authRouter.post(
  '/otp/request',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(otpRequestSchema, req.body);
    const identifier = input.identifier.trim();
    const code = generateOtp(6);
    const isPhone = /^\+?\d{7,15}$/.test(identifier);
    const message = otpMessage(code, Math.round(env.otpTtlSeconds / 60));

    let channel: string;
    let deliveryStatus: 'SENT' | 'SIMULATED' | 'FAILED';
    let devCode: string | undefined;
    if (isPhone) {
      const result = await smsProvider.send(identifier, message);
      channel = `SMS:${result.provider}`;
      deliveryStatus = result.status;
    } else {
      channel = 'EMAIL:unconfigured';
      deliveryStatus = 'SIMULATED';
    }

    if (!env.isProduction) devCode = code;

    // Store a code only when it was accepted for delivery or exposed locally
    // for development; production must not issue unusable email/console codes.
    if (deliveryStatus === 'SENT' || devCode) {
      await prisma.otpCode.create({
        data: {
          identifier,
          purpose: input.purpose,
          codeHash: sha256(`${identifier}:${code}`),
          expiresAt: new Date(Date.now() + env.otpTtlSeconds * 1000),
        },
      });
    }

    await audit({
      action: 'auth.otp.request',
      entity: 'OtpCode',
      entityId: identifier,
      metadata: { purpose: input.purpose, deliveryStatus, channel },
      req,
    });
    ok(
      res,
      { sent: deliveryStatus === 'SENT', simulated: deliveryStatus === 'SIMULATED', deliveryStatus, channel, devCode },
      { expiresInSeconds: env.otpTtlSeconds },
    );
  }),
);

authRouter.post(
  '/otp/verify',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(otpVerifySchema, req.body);
    const identifier = input.identifier.trim();

    const record = await prisma.otpCode.findFirst({
      where: { identifier, purpose: input.purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw unauthorized('No active code found. Please request a new one.');
    if (record.expiresAt.getTime() < Date.now()) throw unauthorized('This code has expired. Please request a new one.');
    if (record.attempts >= 5) throw unauthorized('Too many incorrect attempts. Please request a new code.');

    if (record.codeHash !== sha256(`${identifier}:${input.code}`)) {
      await prisma.otpCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw unauthorized('Incorrect verification code.');
    }

    await prisma.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } });

    const isPhone = /^\+?\d{7,15}$/.test(identifier);
    let user = await prisma.user.findFirst({
      where: isPhone ? { phone: identifier } : { email: identifier.toLowerCase() },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: isPhone ? null : identifier.toLowerCase(),
          phone: isPhone ? identifier : null,
          isPhoneVerified: isPhone,
          isEmailVerified: !isPhone,
          role: 'PATIENT',
          profile: { create: { fullName: isPhone ? 'MEDASTER User' : identifier.split('@')[0]! } },
        },
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: isPhone ? { isPhoneVerified: true } : { isEmailVerified: true },
      });
    }

    const session = await issueSession(user, res, req);
    await audit({ action: 'auth.otp.verify', entity: 'User', entityId: user.id, actorUserId: user.id, actorRole: user.role as User['role'], req });
    ok(res, session);
  }),
);

authRouter.post(
  '/password/reset/request',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(passwordResetRequestSchema, req.body);
    const identifier = input.identifier.trim();
    const isPhone = /^\+?\d{7,15}$/.test(identifier);

    const user = await prisma.user.findFirst({
      where: isPhone ? { phone: identifier } : { email: identifier.toLowerCase() },
    });

    // Never leak whether an account exists — always respond success-shaped.
    if (!user) {
      const deliveryStatus = 'SIMULATED' as const;
      const channel = isPhone ? 'SMS:unconfigured' : 'EMAIL:unconfigured';
      await audit({
        action: 'auth.password.reset.request',
        entity: 'OtpCode',
        entityId: identifier,
        metadata: { purpose: 'RESET_PASSWORD', deliveryStatus, channel, accountExists: false },
        req,
      });
      ok(
        res,
        { sent: false, simulated: true, deliveryStatus, channel, devCode: undefined },
        { expiresInSeconds: env.otpTtlSeconds },
      );
      return;
    }

    const code = generateOtp(6);
    const message = passwordResetMessage(code, Math.round(env.otpTtlSeconds / 60));

    let channel: string;
    let deliveryStatus: 'SENT' | 'SIMULATED' | 'FAILED';
    let devCode: string | undefined;
    if (isPhone) {
      const result = await smsProvider.send(identifier, message);
      channel = `SMS:${result.provider}`;
      deliveryStatus = result.status;
    } else {
      channel = 'EMAIL:unconfigured';
      deliveryStatus = 'SIMULATED';
    }

    if (!env.isProduction) devCode = code;

    // Store a code only when it was accepted for delivery or exposed locally.
    if (deliveryStatus === 'SENT' || devCode) {
      await prisma.otpCode.create({
        data: {
          identifier,
          purpose: 'RESET_PASSWORD',
          codeHash: sha256(`${identifier}:${code}`),
          expiresAt: new Date(Date.now() + env.otpTtlSeconds * 1000),
        },
      });
    }

    await audit({
      action: 'auth.password.reset.request',
      entity: 'OtpCode',
      entityId: identifier,
      metadata: { purpose: 'RESET_PASSWORD', deliveryStatus, channel, accountExists: true },
      req,
    });
    ok(
      res,
      { sent: deliveryStatus === 'SENT', simulated: deliveryStatus === 'SIMULATED', deliveryStatus, channel, devCode },
      { expiresInSeconds: env.otpTtlSeconds },
    );
  }),
);

authRouter.post(
  '/password/reset/confirm',
  authLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(passwordResetConfirmSchema, req.body);
    const identifier = input.identifier.trim();

    const record = await prisma.otpCode.findFirst({
      where: { identifier, purpose: 'RESET_PASSWORD', consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw unauthorized('No active reset code found. Please request a new one.');
    if (record.expiresAt.getTime() < Date.now()) throw unauthorized('This code has expired. Please request a new one.');
    if (record.attempts >= 5) throw unauthorized('Too many incorrect attempts. Please request a new code.');

    if (record.codeHash !== sha256(`${identifier}:${input.code}`)) {
      await prisma.otpCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw unauthorized('Incorrect verification code.');
    }

    const isPhone = /^\+?\d{7,15}$/.test(identifier);
    const user = await prisma.user.findFirst({
      where: isPhone ? { phone: identifier } : { email: identifier.toLowerCase() },
    });
    if (!user || !user.isActive || user.deletedAt) throw unauthorized('This account is not active.');

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
    ]);

    await audit({
      action: 'auth.password.reset.confirm',
      entity: 'User',
      entityId: user.id,
      actorUserId: user.id,
      actorRole: user.role as User['role'],
      req,
    });

    // Account-security notice to the owner. This concerns the user's own
    // action, so it is attempted whenever an SMS provider is configured and is
    // never allowed to break the security-critical password change.
    try {
      if (user.phone) {
        await notifyUser({
          userId: user.id,
          title: 'Password changed',
          body: passwordChangedMessage(),
          channel: 'SMS',
          phone: user.phone,
        });
      }
    } catch (error) {
      logger.warn('Failed to send password-change SMS', {
        userId: user.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    ok(res, { ok: true });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw notFound('User not found');
    const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
    ok(res, { user: serializeUser(user), profile: serializeProfile(profile) }, { demoMode: isDemoMode });
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asHandler(async (req, res) => {
    await prisma.userSession.updateMany({
      where: { userId: req.user!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit({ action: 'auth.logout', entity: 'User', entityId: req.user!.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, { ok: true });
  }),
);
