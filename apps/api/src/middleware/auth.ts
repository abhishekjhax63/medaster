import type { NextFunction, Request, Response } from 'express';
import type { Permission, UserRole } from '@medaster/shared-types';
import { PERMISSIONS } from '@medaster/shared-types';
import { prisma } from '../lib/prisma.js';
import { verifyAccessToken } from '../lib/auth.js';
import { forbidden, unauthorized } from '../lib/errors.js';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  sessionId: string;
  email: string | null;
  phone: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const q = req.query.access_token;
  if (typeof q === 'string') return q;
  return null;
}

/** Requires a valid, non-revoked session. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) throw unauthorized();
    const payload = verifyAccessToken(token);

    const session = await prisma.userSession.findUnique({ where: { tokenId: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw unauthorized('Your session is no longer valid. Please sign in again.');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || user.deletedAt) throw unauthorized('This account is not active.');

    req.user = {
      id: user.id,
      role: user.role as UserRole,
      sessionId: session.id,
      email: user.email,
      phone: user.phone,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden(`This action requires one of: ${roles.join(', ')}`));
    }
    next();
  };
}

export function requirePermission(permission: Permission) {
  const allowed = PERMISSIONS[permission] as readonly UserRole[];
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!allowed.includes(req.user.role)) {
      return next(forbidden(`Your role (${req.user.role}) cannot perform "${permission}"`));
    }
    next();
  };
}

/** Attaches req.user when a valid token exists, but never blocks the request. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (user && user.isActive && !user.deletedAt) {
      req.user = {
        id: user.id,
        role: user.role as UserRole,
        sessionId: payload.sid,
        email: user.email,
        phone: user.phone,
      };
    }
  } catch {
    // ignore — treated as anonymous
  }
  next();
}
