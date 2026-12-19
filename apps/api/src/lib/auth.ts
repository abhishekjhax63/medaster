import { randomBytes, createHash, createCipheriv, createDecipheriv, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@medaster/shared-types';
import { env } from '../env.js';
import { AppError } from './errors.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  sid: string;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAccessToken(payload: AccessTokenPayload): { token: string; expiresAt: Date } {
  const token = jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
  const decoded = jwt.decode(token) as { exp?: number } | null;
  const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 864e5);
  return { token, expiresAt };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    return jwt.verify(token, env.jwtSecret) as AccessTokenPayload;
  } catch {
    throw new AppError('UNAUTHORIZED', 'Your session has expired. Please sign in again.', 401);
  }
}

export function newTokenId(): string {
  return randomUUID();
}

/**
 * Isolated demo identity used by the one-click Hackathon Demo Login. The
 * account is seeded with clearly-labelled synthetic data and a short-lived,
 * cancellable session. Demo accounts must never trigger real-world side
 * effects (no real SMS, bookings or payments).
 */
export const DEMO_PATIENT_EMAIL = 'patient@medaster.demo';

export function isDemoAccount(email?: string | null): boolean {
  return typeof email === 'string' && email.toLowerCase().endsWith('@medaster.demo');
}

export function generateOtp(length = 6): string {
  const digits = '0123456789';
  let out = '';
  const bytes = randomBytes(length);
  for (let i = 0; i < length; i += 1) {
    out += digits[bytes[i]! % 10];
  }
  return out;
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * AES-256-GCM encryption for sensitive-at-rest fields (integration credentials,
 * CCTV stream URLs). Key is derived from JWT_SECRET so no extra secret is
 * required, but production deployments should set a dedicated key.
 */
function encryptionKey(): Buffer {
  return createHash('sha256').update(`meda-enc:${env.jwtSecret}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, dataB64] = payload.split(':');
  if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) {
    throw new AppError('DECRYPTION_ERROR', 'Stored secret is malformed', 500);
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

/** Mask a phone/email for display in logs and admin views. */
export function maskContact(value: string): string {
  if (value.includes('@')) {
    const [user, domain] = value.split('@');
    const visible = user!.slice(0, 2);
    return `${visible}***@${domain}`;
  }
  if (value.length <= 4) return '***';
  return `${'*'.repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
}
