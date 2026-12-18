import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';

/**
 * Robust env loader: looks for a `.env` in the api package, its workspace root
 * and the current working directory. The first one found wins (root .env is
 * the canonical MEDASTER config file).
 */
function loadEnvFiles() {
  const cwd = process.cwd();
  const candidates = [
    resolve(cwd, '../../.env'),
    resolve(cwd, '.env'),
    resolve(dirname(new URL(import.meta.url).pathname), '../../../.env'),
    resolve(dirname(new URL(import.meta.url).pathname), '../.env'),
  ];
  for (const file of candidates) {
    if (existsSync(file)) loadDotenv({ path: file, override: false });
  }
}

loadEnvFiles();

function str(key: string, fallback = ''): string {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
}

function num(key: string, fallback: number): number {
  const value = Number(process.env[key]);
  return Number.isFinite(value) ? value : fallback;
}

function list(key: string, fallback: string[] = []): string[] {
  const raw = str(key);
  if (!raw) return fallback;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export type PlatformModeValue = 'demo' | 'production';

export const env = {
  nodeEnv: str('NODE_ENV', 'development'),
  isProduction: str('NODE_ENV', 'development') === 'production',
  port: num('PORT', 4000),
  apiPublicUrl: str('API_PUBLIC_URL', 'http://localhost:4000'),
  webPublicUrl: str('WEB_PUBLIC_URL', 'http://localhost:3000'),
  corsOrigins: list('CORS_ORIGINS', ['http://localhost:3000', 'http://localhost:8081']),

  databaseUrl: str('DATABASE_URL', 'file:./dev.db'),
  redisUrl: str('REDIS_URL'),

  jwtSecret: str('JWT_SECRET', 'medaster-dev-secret-change-me'),
  jwtExpiresIn: str('JWT_EXPIRES_IN', '7d'),
  otpTtlSeconds: num('OTP_TTL_SECONDS', 300),

  locationProvider: str('LOCATION_PROVIDER', 'geoapify') as 'geoapify' | 'google' | 'osm' | 'none',
  locationApiKey: str('LOCATION_API_KEY'),

  aiProvider: str('AI_PROVIDER', 'mock') as 'openai' | 'gemini' | 'mock',
  aiApiKey: str('AI_API_KEY'),
  aiModel: str('AI_MODEL', 'gemini-flash-latest'),
  aiVisionModel: str('AI_VISION_MODEL', 'gemini-flash-latest'),

  smsProvider: str('SMS_PROVIDER', 'console') as 'twilio' | 'msg91' | 'fast2sms' | 'console',
  smsApiKey: str('SMS_API_KEY'),
  smsApiSecret: str('SMS_API_SECRET'),
  smsSenderId: str('SMS_SENDER_ID', 'MEDASTER'),
  twilioAccountSid: str('TWILIO_ACCOUNT_SID'),
  twilioFromNumber: str('TWILIO_FROM_NUMBER'),
  msg91AuthKey: str('MSG91_AUTH_KEY'),
  msg91TemplateId: str('MSG91_TEMPLATE_ID'),

  expoAccessToken: str('EXPO_ACCESS_TOKEN'),
  pushConfig: str('PUSH_NOTIFICATION_CONFIG'),

  storageDriver: str('STORAGE_DRIVER', 'local') as 'local' | 's3',
  storageLocalDir: resolve(process.cwd(), str('STORAGE_LOCAL_DIR', './storage')),
  s3Bucket: str('S3_BUCKET'),
  s3Region: str('S3_REGION'),
  s3AccessKeyId: str('S3_ACCESS_KEY_ID'),
  s3SecretAccessKey: str('S3_SECRET_ACCESS_KEY'),

  mode: str('MEDASTER_MODE', 'demo') as PlatformModeValue,

  /**
   * A booking is only auto-CONFIRMED when a real schedule source is connected
   * (e.g. a partner HIS). With "none", bookings stay REQUESTED — never faked.
   */
  appointmentConfirmationSource: str('APPOINTMENT_CONFIRMATION_SOURCE', 'none'),
  diagnosticConfirmationSource: str('DIAGNOSTIC_CONFIRMATION_SOURCE', 'none'),

  rateLimitWindowMs: num('RATE_LIMIT_WINDOW_MS', 60_000),
  rateLimitMax: num('RATE_LIMIT_MAX', 120),

  hisWebhookSecret: str('HIS_WEBHOOK_SECRET'),
  cctvIngestToken: str('CCTV_INGEST_TOKEN'),
  visionServiceUrl: str('VISION_SERVICE_URL'),
} as const;

export const isDemoMode = env.mode === 'demo';
