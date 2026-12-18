import type { FreshnessLevel, Provenance, RecordVerificationStatus } from '@medaster/shared-types';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Default ageing ladder for directory records (doctors, labs, tests). */
const DEFAULT_THRESHOLDS = {
  live: 15 * MINUTE,
  recent: DAY,
  stale: 30 * DAY,
};

/**
 * Classify how fresh a record is. A record with no timestamp is UNKNOWN —
 * never assumed fresh.
 */
export function freshnessFrom(
  lastUpdatedAt: Date | string | null | undefined,
  thresholds: { live: number; recent: number; stale: number } = DEFAULT_THRESHOLDS,
): FreshnessLevel {
  if (!lastUpdatedAt) return 'UNKNOWN';
  const at = typeof lastUpdatedAt === 'string' ? new Date(lastUpdatedAt) : lastUpdatedAt;
  const age = Date.now() - at.getTime();
  if (Number.isNaN(age)) return 'UNKNOWN';
  if (age <= thresholds.live) return 'LIVE';
  if (age <= thresholds.recent) return 'RECENT';
  if (age <= thresholds.stale) return 'STALE';
  return 'OUTDATED';
}

/**
 * Build the provenance envelope carried by every dynamic record.
 * Data source, verification status and freshness are always explicit.
 */
export function buildProvenance(input: {
  source: string | null;
  sourceUrl?: string | null;
  verificationStatus: string;
  lastUpdatedAt: Date | string | null;
  isDemo: boolean;
  thresholds?: { live: number; recent: number; stale: number };
}): Provenance {
  const lastUpdatedAtIso =
    input.lastUpdatedAt instanceof Date
      ? input.lastUpdatedAt.toISOString()
      : (input.lastUpdatedAt ?? null);
  return {
    source: input.source ?? 'UNKNOWN',
    sourceUrl: input.sourceUrl ?? null,
    verificationStatus: input.verificationStatus as RecordVerificationStatus,
    lastUpdatedAt: lastUpdatedAtIso,
    freshness: freshnessFrom(input.lastUpdatedAt, input.thresholds),
    isDemo: input.isDemo,
  };
}

/** JSON helper — stored enum-ish lists are persisted as JSON strings. */
export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function parseJson<T>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}
