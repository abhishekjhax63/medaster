import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { env } from '../env.js';

/** Global API limiter — protects every endpoint. */
export const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down and try again shortly.' },
  },
});

/** Stricter limiter for auth + OTP endpoints to slow credential stuffing. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const body = req.body as { identifier?: string } | undefined;
    return `${req.ip}:${body?.identifier ?? ''}`;
  },
  message: {
    ok: false,
    error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait before trying again.' },
  },
});

/** Emergency trigger limiter — prevents accidental alert storms while allowing retries. */
export const emergencyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: { code: 'RATE_LIMITED', message: 'Too many emergency requests. Please wait a moment.' },
  },
});
