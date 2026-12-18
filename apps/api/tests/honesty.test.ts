import { describe, expect, it } from 'vitest';
import {
  booleanQuerySchema,
  consentUpdateSchema,
  createAppointmentSchema,
  createDiagnosticBookingSchema,
  doctorSearchQuerySchema,
  diagnosticSearchQuerySchema,
  emergencyHealthIdSchema,
  upsertTestPriceSchema,
} from '@medaster/validation';
import { buildProvenance, freshnessFrom } from '../src/lib/provenance.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('freshness ladder', () => {
  it('treats a record with no timestamp as UNKNOWN, never fresh', () => {
    expect(freshnessFrom(null)).toBe('UNKNOWN');
    expect(freshnessFrom(undefined)).toBe('UNKNOWN');
    expect(freshnessFrom('not-a-date')).toBe('UNKNOWN');
  });

  it('classifies age into LIVE / RECENT / STALE / OUTDATED', () => {
    const now = Date.now();
    expect(freshnessFrom(new Date(now))).toBe('LIVE');
    expect(freshnessFrom(new Date(now - 2 * HOUR))).toBe('RECENT');
    expect(freshnessFrom(new Date(now - 10 * DAY))).toBe('STALE');
    expect(freshnessFrom(new Date(now - 60 * DAY))).toBe('OUTDATED');
  });
});

describe('provenance envelope', () => {
  it('always carries source, verification, timestamp and freshness', () => {
    const provenance = buildProvenance({
      source: 'OSM',
      sourceUrl: 'https://www.openstreetmap.org',
      verificationStatus: 'UNVERIFIED',
      lastUpdatedAt: null,
      isDemo: false,
    });
    expect(provenance).toEqual({
      source: 'OSM',
      sourceUrl: 'https://www.openstreetmap.org',
      verificationStatus: 'UNVERIFIED',
      lastUpdatedAt: null,
      freshness: 'UNKNOWN',
      isDemo: false,
    });
  });

  it('flags demo records so they can be labelled in the UI', () => {
    expect(
      buildProvenance({
        source: 'PLATFORM',
        verificationStatus: 'UNVERIFIED',
        lastUpdatedAt: new Date(),
        isDemo: true,
      }).isDemo,
    ).toBe(true);
  });
});

describe('directory search validation', () => {
  it('accepts a valid doctor search query and coerces numeric fields', () => {
    const result = doctorSearchQuerySchema.safeParse({ lat: '19.076', lng: '72.8777', radiusKm: '5' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.lat).toBe(19.076);
      expect(result.data.radiusKm).toBe(5);
    }
  });

  it('respects "false" query booleans (unlike naive coercion)', () => {
    expect(booleanQuerySchema.parse('false')).toBe(false);
    expect(booleanQuerySchema.parse('0')).toBe(false);
    expect(booleanQuerySchema.parse('true')).toBe(true);
    const result = diagnosticSearchQuerySchema.safeParse({ homeCollection: 'false' });
    expect(result.success && result.data.homeCollection).toBe(false);
  });
});

describe('booking & price honesty', () => {
  it('requires an offset-aware ISO timestamp for an appointment', () => {
    expect(
      createAppointmentSchema.safeParse({ doctorId: 'd1', scheduledAt: '2026-12-20T10:00:00.000Z' }).success,
    ).toBe(true);
    expect(createAppointmentSchema.safeParse({ doctorId: 'd1', scheduledAt: '2026-12-20' }).success).toBe(false);
  });

  it('requires at least one test for a diagnostic booking', () => {
    expect(
      createDiagnosticBookingSchema.safeParse({
        labId: 'l1',
        testIds: [],
        scheduledAt: '2026-12-20T10:00:00.000Z',
      }).success,
    ).toBe(false);
  });

  it('rejects an implausibly large price', () => {
    expect(upsertTestPriceSchema.safeParse({ labId: 'l', testId: 't', amount: 1_000_000 }).success).toBe(true);
    expect(upsertTestPriceSchema.safeParse({ labId: 'l', testId: 't', amount: 9_999_999 }).success).toBe(false);
  });
});

describe('emergency health id validation', () => {
  it('accepts a 4-8 digit access PIN and rejects shorter ones', () => {
    expect(emergencyHealthIdSchema.safeParse({ accessPin: '1234' }).success).toBe(true);
    expect(emergencyHealthIdSchema.safeParse({ accessPin: '12' }).success).toBe(false);
    expect(emergencyHealthIdSchema.safeParse({ accessPin: 'abcd' }).success).toBe(false);
  });

  it('only accepts known consent scopes', () => {
    expect(consentUpdateSchema.safeParse({ scope: 'EMERGENCY_ACCESS', granted: true }).success).toBe(true);
    expect(consentUpdateSchema.safeParse({ scope: 'SELL_DATA', granted: true }).success).toBe(false);
  });
});
