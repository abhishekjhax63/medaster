import { Router } from 'express';
import { z } from 'zod';
import type {
  DiagnosticBooking as BookingRecord,
  DiagnosticLab as LabRecord,
  DiagnosticReport as ReportRecord,
  DiagnosticTest as TestRecord,
  ProviderTestPrice as PriceRecord,
} from '@prisma/client';
import type {
  DiagnosticBooking,
  DiagnosticLabSearchItem,
  DiagnosticPriceOption,
  DiagnosticReport,
  DiagnosticTest,
  ProviderTestPrice,
  RecordDataSource,
  RecordVerificationStatus,
} from '@medaster/shared-types';
import {
  createDiagnosticBookingSchema,
  diagnosticSearchQuerySchema,
  listQuerySchema,
  updateDiagnosticBookingStatusSchema,
  upsertDiagnosticTestSchema,
  upsertLabSchema,
  upsertTestPriceSchema,
} from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, paginationMeta, parseOrThrow, routeParam } from '../lib/http.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { boundingBox, distanceMeters } from '../lib/geo.js';
import { buildProvenance, parseJson, parseJsonArray } from '../lib/provenance.js';
import { locationProvider } from '../providers/location.js';
import { env, isDemoMode } from '../env.js';

export const diagnosticsRouter = Router();

/** Prices age out — a price captured longer ago than this is shown as STALE. */
const PRICE_STALE_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * A price is only VERIFIED when amount + a real source + a capture date exist.
 * Otherwise it is UNVERIFIED; old verified prices degrade to STALE.
 */
function priceVerificationStatus(price: PriceRecord): ProviderTestPrice['verificationStatus'] {
  if (price.verificationStatus === 'REJECTED') return 'REJECTED';
  if (!price.source) return 'UNVERIFIED';
  if (Date.now() - price.capturedAt.getTime() > PRICE_STALE_MS) return 'STALE';
  return 'VERIFIED';
}

function serializePrice(price: PriceRecord): ProviderTestPrice {
  return {
    id: price.id,
    labId: price.labId,
    testId: price.testId,
    amount: price.amount,
    currency: price.currency,
    source: price.source,
    sourceUrl: price.sourceUrl,
    effectiveFrom: price.effectiveFrom?.toISOString() ?? null,
    effectiveTo: price.effectiveTo?.toISOString() ?? null,
    verificationStatus: priceVerificationStatus(price),
    verifiedAt: price.verifiedAt?.toISOString() ?? null,
    capturedAt: price.capturedAt.toISOString(),
  };
}

function serializeTest(test: TestRecord): DiagnosticTest {
  return {
    id: test.id,
    labId: test.labId,
    name: test.name,
    slug: test.slug,
    category: test.category,
    description: test.description,
    sampleType: test.sampleType,
    fastingRequired: test.fastingRequired,
    reportTatHours: test.reportTatHours,
    isActive: test.isActive,
    provenance: buildProvenance({
      source: test.dataSource,
      verificationStatus: test.verificationStatus,
      lastUpdatedAt: test.updatedAt,
      isDemo: test.isDemo,
    }),
  };
}

function serializeLab(lab: LabRecord): Omit<DiagnosticLabSearchItem, 'distanceMeters' | 'testCount' | 'cheapestVerifiedPrice'> {
  return {
    id: lab.id,
    name: lab.name,
    addressLine: lab.addressLine,
    city: lab.city,
    state: lab.state,
    postcode: lab.postcode,
    location:
      lab.latitude !== null && lab.longitude !== null
        ? { lat: lab.latitude, lng: lab.longitude }
        : null,
    phone: lab.phone,
    email: lab.email,
    homeCollectionAvailable: lab.homeCollectionAvailable,
    homeCollectionFee: lab.homeCollectionFee,
    accreditations: parseJsonArray(lab.accreditationsJson),
    isActive: lab.isActive,
    verificationStatus: lab.verificationStatus as RecordVerificationStatus,
    provenance: buildProvenance({
      source: lab.dataSource,
      sourceUrl: lab.dataSourceUrl,
      verificationStatus: lab.verificationStatus,
      lastUpdatedAt: lab.lastSyncedAt ?? lab.updatedAt,
      isDemo: lab.isDemo,
    }),
  };
}

function serializeReport(report: ReportRecord): DiagnosticReport {
  return {
    id: report.id,
    bookingId: report.bookingId,
    labId: report.labId,
    status: report.status as DiagnosticReport['status'],
    fileDocumentId: report.fileDocumentId,
    summary: parseJson<Record<string, unknown>>(report.summaryJson),
    reportedAt: report.reportedAt?.toISOString() ?? null,
    verificationStatus: report.verificationStatus as RecordVerificationStatus,
    source: report.source,
  };
}

async function serializeBooking(booking: BookingRecord & { items?: { testId: string; amount: number | null; currency: string; test?: { name: string } }[]; report?: ReportRecord | null; lab?: { name: string } | null }): Promise<DiagnosticBooking> {
  const lab = booking.lab ?? (await prisma.diagnosticLab.findUnique({ where: { id: booking.labId } }));
  const items = booking.items ?? (await prisma.diagnosticBookingItem.findMany({ where: { bookingId: booking.id }, include: { test: true } }));
  const report = booking.report ?? (await prisma.diagnosticReport.findUnique({ where: { bookingId: booking.id } }));
  return {
    id: booking.id,
    userId: booking.userId,
    labId: booking.labId,
    labName: lab?.name ?? 'Diagnostic lab',
    scheduledAt: booking.scheduledAt.toISOString(),
    collectionMode: booking.collectionMode as DiagnosticBooking['collectionMode'],
    status: booking.status as DiagnosticBooking['status'],
    addressLine: booking.addressLine,
    location:
      booking.latitude !== null && booking.longitude !== null
        ? { lat: booking.latitude, lng: booking.longitude }
        : null,
    totalAmount: booking.totalAmount,
    currency: booking.currency,
    confirmationSource: booking.confirmationSource,
    confirmationCode: booking.confirmationCode,
    confirmedAt: booking.confirmedAt?.toISOString() ?? null,
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    notes: booking.notes,
    items: items.map((i) => ({
      testId: i.testId,
      testName: i.test?.name ?? 'Test',
      amount: i.amount,
      currency: i.currency,
    })),
    report: report ? serializeReport(report) : null,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}

async function resolveOrigin(location?: { lat: number; lng: number }, city?: string) {
  if (location) return location;
  if (!city) return null;
  const suggestions = await locationProvider.autocomplete(city, undefined, 1).catch(() => []);
  return suggestions[0] ? { lat: suggestions[0].lat, lng: suggestions[0].lng } : null;
}

// ---------------------------------------------------------------------------
// Search & catalog
// ---------------------------------------------------------------------------

diagnosticsRouter.get(
  '/search',
  asHandler(async (req, res) => {
    const q = parseOrThrow(diagnosticSearchQuerySchema, req.query);
    const origin = await resolveOrigin(
      q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined,
      q.city,
    );

    const where: Record<string, unknown> = {
      isActive: true,
      ...(!isDemoMode ? { verificationStatus: { in: ['VERIFIED', 'PARTNER_CONFIRMED'] } } : {}),
    };
    if (q.city) where.city = { contains: q.city };
    if (q.homeCollection) where.homeCollectionAvailable = true;
    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.latitude = { gte: bb.minLat, lte: bb.maxLat };
      where.longitude = { gte: bb.minLng, lte: bb.maxLng };
    }

    const labs = await prisma.diagnosticLab.findMany({ where, take: 200 });

    // Which tests match the search term (used for both lab filtering and prices).
    const matchingTests = q.test
      ? await prisma.diagnosticTest.findMany({
          where: { name: { contains: q.test }, isActive: true },
          take: 50,
        })
      : [];

    const labIds = labs.map((l) => l.id);
    const counts = await prisma.diagnosticTest.groupBy({
      by: ['labId'],
      where: { labId: { in: labIds }, isActive: true },
      _count: { _all: true },
    });
    const countByLab = new Map(counts.map((c) => [c.labId, c._count._all]));

    const priceRecords = await prisma.providerTestPrice.findMany({ where: { labId: { in: labIds } } });
    const verifiedPriceByLab = new Map<string, number>();
    for (const p of priceRecords) {
      if (priceVerificationStatus(p) !== 'VERIFIED') continue;
      const current = verifiedPriceByLab.get(p.labId);
      if (current === undefined || p.amount < current) verifiedPriceByLab.set(p.labId, p.amount);
    }

    let labItems: DiagnosticLabSearchItem[] = labs.map((lab) => {
      const base = serializeLab(lab);
      return {
        ...base,
        distanceMeters: origin && base.location ? distanceMeters(origin, base.location) : null,
        testCount: countByLab.get(lab.id) ?? 0,
        cheapestVerifiedPrice: verifiedPriceByLab.get(lab.id) ?? null,
      };
    });
    if (origin) labItems = labItems.filter((l) => (l.distanceMeters ?? Infinity) <= q.radiusKm * 1000);
    // Only keep labs that actually offer the searched test.
    if (q.test) {
      const testIds = new Set(matchingTests.map((t) => t.id));
      const offering = await prisma.providerTestPrice.findMany({
        where: { testId: { in: [...testIds] }, labId: { in: labIds } },
        select: { labId: true },
      });
      const offeringLabIds = new Set(offering.map((o) => o.labId));
      labItems = labItems.filter((l) => offeringLabIds.has(l.id));
    }

    labItems.sort((a, b) => {
      if (q.sort === 'price') {
        return (a.cheapestVerifiedPrice ?? Infinity) - (b.cheapestVerifiedPrice ?? Infinity);
      }
      return (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity);
    });

    // Price comparison rows for the searched test.
    let prices: DiagnosticPriceOption[] = [];
    if (q.test && matchingTests.length > 0) {
      const testIds = matchingTests.map((t) => t.id);
      const rows = await prisma.providerTestPrice.findMany({
        where: { testId: { in: testIds }, labId: { in: labItems.map((l) => l.id) } },
        include: { test: true },
      });
      prices = rows.map((row) => {
        const lab = labs.find((l) => l.id === row.labId)!;
        const labItem = labItems.find((l) => l.id === row.labId);
        return {
          labId: row.labId,
          labName: lab.name,
          labCity: lab.city,
          distanceMeters: labItem?.distanceMeters ?? null,
          testId: row.testId,
          testName: row.test.name,
          amount: row.amount,
          currency: row.currency,
          price: serializePrice(row),
          homeCollectionAvailable: lab.homeCollectionAvailable,
          homeCollectionFee: lab.homeCollectionFee,
        };
      });
    }

    const start = (q.page - 1) * q.pageSize;
    ok(
      res,
      {
        labs: labItems.slice(start, start + q.pageSize),
        prices,
        notice:
          'Prices are only marked "Verified" when a lab/catalog source and a capture date are on record; older prices are shown as "Stale". Always reconfirm the final price with the lab before booking.',
      },
      { ...paginationMeta(q.page, q.pageSize, labItems.length), demoMode: isDemoMode },
    );
  }),
);

diagnosticsRouter.get(
  '/tests',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const tests = await prisma.diagnosticTest.findMany({
      where: {
        isActive: true,
        ...(q.search ? { name: { contains: q.search } } : {}),
      },
      take: q.pageSize,
      skip: (q.page - 1) * q.pageSize,
      orderBy: { name: 'asc' },
    });
    const total = await prisma.diagnosticTest.count({
      where: { isActive: true, ...(q.search ? { name: { contains: q.search } } : {}) },
    });
    ok(res, tests.map(serializeTest), paginationMeta(q.page, q.pageSize, total));
  }),
);

diagnosticsRouter.get(
  '/labs/:id',
  asHandler(async (req, res) => {
    const labId = routeParam(req, 'id');
    const lab = await prisma.diagnosticLab.findFirst({ where: { id: labId, isActive: true } });
    if (!lab) throw notFound('Diagnostic lab not found');
    const prices = await prisma.providerTestPrice.findMany({
      where: { labId },
      include: { test: true },
      orderBy: { amount: 'asc' },
    });
    ok(res, {
      lab: serializeLab(lab),
      tests: prices.map((p) => ({ ...serializeTest(p.test), price: serializePrice(p) })),
      notice: 'The lab confirms the final price and sample requirements at collection.',
    });
  }),
);

// ---------------------------------------------------------------------------
// Lab admin: catalog & price management
// ---------------------------------------------------------------------------

async function assertLabAccess(userId: string, role: string, labId: string) {
  if (role === 'PLATFORM_ADMIN') return;
  const lab = await prisma.diagnosticLab.findUnique({ where: { id: labId } });
  if (!lab) throw notFound('Diagnostic lab not found');
  if (lab.ownerUserId !== userId) throw forbidden('You are not authorised for this lab.');
}

diagnosticsRouter.post(
  '/labs',
  requireAuth,
  requirePermission('MANAGE_DIAGNOSTIC_LAB'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(upsertLabSchema, req.body);
    if (req.user!.role !== 'PLATFORM_ADMIN') {
      const existing = await prisma.diagnosticLab.findFirst({ where: { ownerUserId: req.user!.id } });
      if (existing) throw forbidden('A lab is already registered for your account. Contact support to add more.');
    }
    const lab = await prisma.diagnosticLab.create({
      data: {
        name: input.name,
        ownerUserId: req.user!.id,
        addressLine: input.addressLine ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        postcode: input.postcode ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        homeCollectionAvailable: input.homeCollectionAvailable ?? false,
        homeCollectionFee: input.homeCollectionFee ?? null,
        accreditationsJson: input.accreditations ? JSON.stringify(input.accreditations) : null,
        verificationStatus: 'PENDING',
      },
    });
    await audit({ action: 'diagnostic.lab.create', entity: 'DiagnosticLab', entityId: lab.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeLab(lab), { notice: 'Lab registered and pending platform verification.' });
  }),
);

diagnosticsRouter.put(
  '/labs/:id',
  requireAuth,
  requirePermission('MANAGE_DIAGNOSTIC_LAB'),
  asHandler(async (req, res) => {
    const labId = routeParam(req, 'id');
    await assertLabAccess(req.user!.id, req.user!.role, labId);
    const input = parseOrThrow(upsertLabSchema, req.body);
    const lab = await prisma.diagnosticLab.update({
      where: { id: labId },
      data: {
        name: input.name,
        addressLine: input.addressLine ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        postcode: input.postcode ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        homeCollectionAvailable: input.homeCollectionAvailable ?? false,
        homeCollectionFee: input.homeCollectionFee ?? null,
        accreditationsJson: input.accreditations ? JSON.stringify(input.accreditations) : null,
        lastSyncedAt: new Date(),
      },
    });
    await audit({ action: 'diagnostic.lab.update', entity: 'DiagnosticLab', entityId: lab.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, serializeLab(lab));
  }),
);

diagnosticsRouter.post(
  '/tests',
  requireAuth,
  requirePermission('MANAGE_DIAGNOSTIC_LAB'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(upsertDiagnosticTestSchema, req.body);
    if (input.labId) await assertLabAccess(req.user!.id, req.user!.role, input.labId);
    const slug = input.slug ?? slugify(input.name);
    const test = await prisma.diagnosticTest.create({
      data: {
        labId: input.labId ?? null,
        name: input.name,
        slug,
        category: input.category ?? null,
        description: input.description ?? null,
        sampleType: input.sampleType ?? null,
        fastingRequired: input.fastingRequired ?? false,
        reportTatHours: input.reportTatHours ?? null,
      },
    });
    await audit({ action: 'diagnostic.test.create', entity: 'DiagnosticTest', entityId: test.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeTest(test));
  }),
);

diagnosticsRouter.put(
  '/prices',
  requireAuth,
  requirePermission('MANAGE_DIAGNOSTIC_LAB'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(upsertTestPriceSchema, req.body);
    await assertLabAccess(req.user!.id, req.user!.role, input.labId);
    const test = await prisma.diagnosticTest.findUnique({ where: { id: input.testId } });
    if (!test) throw notFound('Test not found');

    const data = {
      amount: input.amount,
      currency: input.currency ?? 'INR',
      source: input.source ?? null,
      sourceUrl: input.sourceUrl ?? null,
      capturedAt: new Date(),
      verificationStatus: input.source ? 'VERIFIED' : 'UNVERIFIED',
      verifiedAt: input.source ? new Date() : null,
      verifiedByUserId: input.source ? req.user!.id : null,
    };
    const price = await prisma.providerTestPrice.upsert({
      where: { labId_testId: { labId: input.labId, testId: input.testId } },
      create: { labId: input.labId, testId: input.testId, ...data },
      update: data,
    });
    await audit({ action: 'diagnostic.price.upsert', entity: 'ProviderTestPrice', entityId: price.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { amount: input.amount, verified: Boolean(input.source) }, req });
    ok(res, serializePrice(price));
  }),
);

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

diagnosticsRouter.post(
  '/bookings',
  requireAuth,
  requirePermission('BOOK_DIAGNOSTIC'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(createDiagnosticBookingSchema, req.body);
    const lab = await prisma.diagnosticLab.findFirst({ where: { id: input.labId, isActive: true } });
    if (!lab) throw notFound('Diagnostic lab not found');

    const tests = await prisma.diagnosticTest.findMany({ where: { id: { in: input.testIds } } });
    if (tests.length !== input.testIds.length) throw notFound('One or more selected tests were not found.');

    const prices = await prisma.providerTestPrice.findMany({
      where: { labId: lab.id, testId: { in: input.testIds } },
    });
    const priceByTest = new Map(prices.map((p) => [p.testId, p]));

    // Total only includes prices that are actually on record — never estimated.
    const pricedItems = input.testIds.map((testId) => {
      const price = priceByTest.get(testId);
      return { testId, priceId: price?.id ?? null, amount: price?.amount ?? null, currency: price?.currency ?? 'INR' };
    });
    const allPriced = pricedItems.every((i) => i.amount !== null);
    const homeFee = input.collectionMode === 'HOME_COLLECTION' ? lab.homeCollectionFee ?? 0 : 0;
    const totalAmount = allPriced
      ? pricedItems.reduce((sum, i) => sum + (i.amount ?? 0), 0) + homeFee
      : null;

    const booking = await prisma.diagnosticBooking.create({
      data: {
        userId: req.user!.id,
        labId: lab.id,
        scheduledAt: new Date(input.scheduledAt),
        collectionMode: input.collectionMode ?? 'LAB_VISIT',
        addressLine: input.addressLine ?? null,
        latitude: input.location?.lat ?? null,
        longitude: input.location?.lng ?? null,
        totalAmount,
        notes: input.notes ?? null,
        status: 'REQUESTED',
        items: { create: pricedItems },
      },
    });
    await audit({ action: 'diagnostic.booking.request', entity: 'DiagnosticBooking', entityId: booking.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { labId: lab.id }, req });
    created(res, {
      booking: await serializeBooking(booking),
      confirmedByProvider: false,
      notice:
        'Your diagnostic booking request has been recorded and sent to the lab. It is not confirmed until the lab accepts it.',
    });
  }),
);

diagnosticsRouter.get(
  '/bookings',
  requireAuth,
  asHandler(async (req, res) => {
    const bookings = await prisma.diagnosticBooking.findMany({
      where: { userId: req.user!.id },
      orderBy: { scheduledAt: 'desc' },
      take: 100,
    });
    ok(res, await Promise.all(bookings.map((b) => serializeBooking(b))));
  }),
);

diagnosticsRouter.get(
  '/bookings/incoming',
  requireAuth,
  asHandler(async (req, res) => {
    const lab = await prisma.diagnosticLab.findFirst({ where: { ownerUserId: req.user!.id } });
    if (!lab && req.user!.role !== 'PLATFORM_ADMIN') throw notFound('No lab is linked to your account.');
    const bookings = await prisma.diagnosticBooking.findMany({
      where: lab ? { labId: lab.id } : {},
      orderBy: { scheduledAt: 'asc' },
      take: 200,
    });
    ok(res, await Promise.all(bookings.map((b) => serializeBooking(b))));
  }),
);

diagnosticsRouter.patch(
  '/bookings/:id/status',
  requireAuth,
  asHandler(async (req, res) => {
    const bookingId = routeParam(req, 'id');
    const input = parseOrThrow(updateDiagnosticBookingStatusSchema, req.body);
    const booking = await prisma.diagnosticBooking.findUnique({ where: { id: bookingId } });
    if (!booking) throw notFound('Diagnostic booking not found');

    const lab = await prisma.diagnosticLab.findUnique({ where: { id: booking.labId } });
    const isOwner = booking.userId === req.user!.id;
    const isLab = lab?.ownerUserId === req.user!.id;
    if (!isOwner && !isLab && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You are not authorised to change this booking.');
    }

    const updated = await prisma.diagnosticBooking.update({
      where: { id: bookingId },
      data: {
        status: input.status,
        cancelledAt: input.status === 'CANCELLED' ? new Date() : booking.cancelledAt,
      },
    });
    await audit({ action: 'diagnostic.booking.status', entity: 'DiagnosticBooking', entityId: bookingId, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { status: input.status }, req });
    ok(res, await serializeBooking(updated));
  }),
);

/** The lab publishes a report only when a real file or structured source exists. */
diagnosticsRouter.post(
  '/bookings/:id/report',
  requireAuth,
  asHandler(async (req, res) => {
    const bookingId = routeParam(req, 'id');
    const booking = await prisma.diagnosticBooking.findUnique({ where: { id: bookingId } });
    if (!booking) throw notFound('Diagnostic booking not found');
    const lab = await prisma.diagnosticLab.findUnique({ where: { id: booking.labId } });
    if (lab?.ownerUserId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('Only the lab can publish a report for this booking.');
    }
    const input = parseOrThrow(
      z.object({
        fileDocumentId: z.string().min(1).optional(),
        summary: z.record(z.unknown()).optional(),
        source: z.string().trim().max(160).optional(),
      }),
      req.body,
    );
    if (!input.fileDocumentId && !input.summary) {
      throw badRequest('A report requires an uploaded file or a structured summary.');
    }

    const report = await prisma.diagnosticReport.upsert({
      where: { bookingId },
      create: {
        bookingId,
        labId: booking.labId,
        status: 'READY',
        fileDocumentId: input.fileDocumentId ?? null,
        summaryJson: input.summary ? JSON.stringify(input.summary) : null,
        reportedAt: new Date(),
        verificationStatus: input.fileDocumentId ? 'PARTIALLY_VERIFIED' : 'UNVERIFIED',
        source: input.source ?? null,
      },
      update: {
        status: 'READY',
        fileDocumentId: input.fileDocumentId ?? null,
        summaryJson: input.summary ? JSON.stringify(input.summary) : null,
        reportedAt: new Date(),
        verificationStatus: input.fileDocumentId ? 'PARTIALLY_VERIFIED' : 'UNVERIFIED',
        source: input.source ?? null,
      },
    });
    await prisma.diagnosticBooking.update({ where: { id: bookingId }, data: { status: 'REPORT_READY' } });
    await audit({ action: 'diagnostic.report.publish', entity: 'DiagnosticReport', entityId: report.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeReport(report), { notice: 'Report published. Results must be interpreted by a qualified clinician.' });
  }),
);

diagnosticsRouter.get(
  '/bookings/:id/report',
  requireAuth,
  asHandler(async (req, res) => {
    const bookingId = routeParam(req, 'id');
    const booking = await prisma.diagnosticBooking.findUnique({ where: { id: bookingId } });
    if (!booking) throw notFound('Diagnostic booking not found');
    const lab = await prisma.diagnosticLab.findUnique({ where: { id: booking.labId } });
    if (booking.userId !== req.user!.id && lab?.ownerUserId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You are not authorised to view this report.');
    }
    const report = await prisma.diagnosticReport.findUnique({ where: { bookingId } });
    if (!report) throw notFound('No report is available for this booking yet.');
    ok(res, serializeReport(report));
  }),
);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
