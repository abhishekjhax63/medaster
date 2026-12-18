import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { BedAvailabilitySummary, BedCategory, BedState, Hospital, HospitalBed } from '@medaster/shared-types';
import { BED_CATEGORIES, BED_STATES } from '@medaster/shared-types';
import { hospitalSearchQuerySchema } from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, paginationMeta, parseOrThrow, routeParam } from '../lib/http.js';
import { badRequest, conflict, forbidden, notFound, unauthorized } from '../lib/errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { eventHub } from '../lib/events.js';
import { boundingBox, distanceMeters } from '../lib/geo.js';
import { locationProvider } from '../providers/location.js';
import { env, isDemoMode } from '../env.js';
import { encryptSecret } from '../lib/auth.js';

export const hospitalsRouter = Router();

/** Facility administrators register their own hospital; production listings remain pending review. */
hospitalsRouter.post(
  '/',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(
      z.object({
        name: z.string().trim().min(2).max(160),
        registrationNumber: z.string().trim().max(100).optional(),
        phone: z.string().trim().min(7).max(24),
        emergencyPhone: z.string().trim().min(7).max(24).optional(),
        email: z.string().email().optional(),
        addressLine: z.string().trim().min(3).max(200),
        city: z.string().trim().min(2).max(120),
        state: z.string().trim().max(120).optional(),
        postcode: z.string().trim().max(24).optional(),
        country: z.string().trim().max(80).default('India'),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        adminUserId: z.string().optional(),
      }),
      req.body,
    );

    let adminUserId = req.user!.role === 'HOSPITAL_ADMIN' ? req.user!.id : input.adminUserId ?? null;
    if (adminUserId) {
      const admin = await prisma.user.findFirst({
        where: { id: adminUserId, role: 'HOSPITAL_ADMIN', isActive: true, deletedAt: null },
        select: { id: true },
      });
      if (!admin) throw badRequest('The assigned user must have an active hospital administrator role.');
    }

    const hospital = await prisma.hospital.create({
      data: {
        name: input.name,
        registrationNumber: input.registrationNumber ?? null,
        phone: input.phone,
        emergencyPhone: input.emergencyPhone ?? null,
        email: input.email ?? null,
        addressLine: input.addressLine,
        city: input.city,
        state: input.state ?? null,
        postcode: input.postcode ?? null,
        country: input.country,
        latitude: input.latitude,
        longitude: input.longitude,
        adminUserId,
        verificationStatus: 'PENDING',
        isDemo: false,
      },
    });

    await audit({
      action: 'hospital.register',
      entity: 'Hospital',
      entityId: hospital.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      req,
    });
    created(
      res,
      serializeHospital(hospital, [], 0, false, null),
      { notice: 'Facility registered and pending platform verification.' },
    );
  }),
);

/** Only a hospital admin/staff member of THIS hospital may modify its beds. */
async function assertHospitalAccess(userId: string, role: string, hospitalId: string) {
  if (role === 'PLATFORM_ADMIN') return;
  if (role !== 'HOSPITAL_ADMIN' && role !== 'HOSPITAL_STAFF') {
    throw forbidden('Only hospital administrators or staff can manage hospital beds.');
  }
  const hospital = await prisma.hospital.findUnique({ where: { id: hospitalId } });
  if (!hospital) throw notFound('Hospital not found');
  const isAdmin = hospital.adminUserId === userId;
  const isStaff = await prisma.hospitalStaff.findUnique({
    where: { hospitalId_userId: { hospitalId, userId } },
  });
  if (!isAdmin && !isStaff) throw forbidden('You are not authorised for this hospital.');
}

function summarizeAvailability(
  beds: { category: string; state: string; source: string; confidence: number | null; lastUpdatedAt: Date }[],
  hospitalId: string,
): BedAvailabilitySummary[] {
  const byCategory = new Map<string, BedAvailabilitySummary>();
  for (const bed of beds) {
    const existing =
      byCategory.get(bed.category) ??
      ({
        hospitalId,
        category: bed.category as BedAvailabilitySummary['category'],
        total: 0,
        available: 0,
        occupied: 0,
        reserved: 0,
        awaitingCleaning: 0,
        unavailable: 0,
        unknown: 0,
        source: bed.source as BedAvailabilitySummary['source'],
        confidence: bed.confidence,
        lastUpdatedAt: bed.lastUpdatedAt.toISOString(),
      } satisfies BedAvailabilitySummary);

    existing.total += 1;
    switch (bed.state) {
      case 'AVAILABLE':
        existing.available += 1;
        break;
      case 'OCCUPIED':
        existing.occupied += 1;
        break;
      case 'RESERVED':
        existing.reserved += 1;
        break;
      case 'AWAITING_CLEANING':
        existing.awaitingCleaning += 1;
        break;
      case 'UNAVAILABLE':
        existing.unavailable += 1;
        break;
      default:
        existing.unknown += 1;
    }
    if (bed.lastUpdatedAt.toISOString() > (existing.lastUpdatedAt ?? '')) {
      existing.lastUpdatedAt = bed.lastUpdatedAt.toISOString();
    }
    byCategory.set(bed.category, existing);
  }
  return [...byCategory.values()];
}

async function resolveOrigin(location?: { lat: number; lng: number }, city?: string, postcode?: string) {
  if (location) return location;
  const text = [city, postcode].filter(Boolean).join(' ').trim();
  if (!text) return null;
  const suggestions = await locationProvider.autocomplete(text, undefined, 1).catch(() => []);
  return suggestions[0] ? { lat: suggestions[0].lat, lng: suggestions[0].lng } : null;
}

hospitalsRouter.get(
  '/search',
  asHandler(async (req, res) => {
    const q = parseOrThrow(hospitalSearchQuerySchema, req.query);
    const origin = await resolveOrigin(q.location, q.city, q.postcode);

    const where: Record<string, unknown> = {
      deletedAt: null,
      ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
    };
    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.latitude = { gte: bb.minLat, lte: bb.maxLat };
      where.longitude = { gte: bb.minLng, lte: bb.maxLng };
    }

    const hospitals = await prisma.hospital.findMany({
      where,
      include: { beds: true },
      take: 200,
    });

    const items = hospitals
      .map((h) => {
        const availability = summarizeAvailability(h.beds, h.id);
        const filtered = q.category ? availability.filter((a) => a.category === q.category) : availability;
        const totalAvailable = filtered.reduce((sum, a) => sum + a.available, 0);
        const distance = origin ? distanceMeters(origin, { lat: h.latitude, lng: h.longitude }) : null;
        return {
          hospital: h,
          availability,
          totalAvailable,
          liveConnected: h.hasLiveBedIntegration && h.bedIntegrationStatus === 'CONNECTED',
          distanceMeters: distance,
        };
      })
      .filter((entry) => {
        if (origin && (entry.distanceMeters ?? Infinity) > q.radiusKm * 1000) return false;
        if (q.requireAvailable && entry.totalAvailable === 0) return false;
        return true;
      })
      .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));

    const start = (q.page - 1) * q.pageSize;
    const paged = entriesPage(items.slice(start, start + q.pageSize));

    ok(
      res,
      {
        items: paged,
        ...paginationMeta(q.page, q.pageSize, items.length),
      },
      {
        demoMode: isDemoMode,
        notice:
          'Live bed availability is only shown for hospitals with a connected integration. Others are marked "Live availability not connected".',
      },
    );
  }),
);

function entriesPage(entries: {
  hospital: Awaited<ReturnType<typeof prisma.hospital.findFirst>> & { beds: unknown[] };
  availability: BedAvailabilitySummary[];
  totalAvailable: number;
  liveConnected: boolean;
  distanceMeters: number | null;
}[]) {
  return entries.map((entry) => serializeHospital(entry.hospital!, entry.availability, entry.totalAvailable, entry.liveConnected, entry.distanceMeters));
}

function serializeHospital(
  h: NonNullable<Awaited<ReturnType<typeof prisma.hospital.findFirst>>>,
  availability: BedAvailabilitySummary[],
  totalAvailable: number,
  liveConnected: boolean,
  distanceMetersValue: number | null,
) {
  const hospital: Hospital = {
    id: h.id,
    name: h.name,
    registrationNumber: h.registrationNumber,
    phone: h.phone,
    emergencyPhone: h.emergencyPhone,
    email: h.email,
    address: {
      formatted: [h.addressLine, h.city, h.state, h.postcode].filter(Boolean).join(', '),
      line1: h.addressLine,
      city: h.city,
      state: h.state ?? undefined,
      postcode: h.postcode ?? undefined,
      country: h.country ?? undefined,
    },
    location: { lat: h.latitude, lng: h.longitude },
    verificationStatus: h.verificationStatus as Hospital['verificationStatus'],
    isDemo: h.isDemo,
    hasLiveBedIntegration: h.hasLiveBedIntegration,
    bedIntegrationStatus: h.bedIntegrationStatus as Hospital['bedIntegrationStatus'],
    lastSyncedAt: h.lastSyncedAt ? h.lastSyncedAt.toISOString() : null,
    distanceMeters: distanceMetersValue ?? undefined,
    createdAt: h.createdAt.toISOString(),
    updatedAt: h.updatedAt.toISOString(),
  };
  return { ...hospital, availability, totalAvailable, liveConnected };
}

hospitalsRouter.get(
  '/:id',
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    const hospital = await prisma.hospital.findFirst({
      where: {
        id: hospitalId,
        deletedAt: null,
        ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
      },
      include: { wards: true, beds: true, integrations: true, cameras: true },
    });
    if (!hospital) throw notFound('Hospital not found');

    const availability = summarizeAvailability(hospital.beds, hospital.id);
    const liveConnected = hospital.hasLiveBedIntegration && hospital.bedIntegrationStatus === 'CONNECTED';

    ok(
      res,
      {
        hospital: serializeHospital(hospital, availability, availability.reduce((s, a) => s + a.available, 0), liveConnected, null),
        wards: hospital.wards.map((w) => ({ id: w.id, name: w.name, category: w.category as BedCategory })),
        availability,
        beds: hospital.beds.map(serializeBed),
        integrationStatus: {
          his: hospital.integrations.find((i) => i.kind === 'HIS')?.status ?? 'NOT_CONNECTED',
          cctv: hospital.integrations.find((i) => i.kind === 'CCTV')?.status ?? 'NOT_CONNECTED',
        },
        liveConnected,
        notice: liveConnected
          ? 'Live availability is connected to the hospital system.'
          : 'Live availability not connected. Contact the hospital to confirm current bed availability.',
        cameras: hospital.cameras.map((c) => ({
          id: c.id,
          label: c.label,
          status: c.status,
          bedZonesConfigured: c.bedZonesConfigured,
          hasStreamUrl: Boolean(c.streamUrlEnc),
        })),
      },
      { demoMode: isDemoMode },
    );
  }),
);

function serializeBed(bed: {
  id: string;
  hospitalId: string;
  wardId: string;
  label: string;
  category: string;
  state: string;
  source: string;
  confidence: number | null;
  lastVerifiedByStaffId: string | null;
  lastUpdatedAt: Date;
}): HospitalBed {
  return {
    id: bed.id,
    hospitalId: bed.hospitalId,
    wardId: bed.wardId,
    label: bed.label,
    category: bed.category as HospitalBed['category'],
    state: bed.state as BedState,
    source: bed.source as HospitalBed['source'],
    confidence: bed.confidence,
    lastVerifiedByStaffId: bed.lastVerifiedByStaffId,
    lastUpdatedAt: bed.lastUpdatedAt.toISOString(),
  };
}

hospitalsRouter.get(
  '/:id/beds',
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    const hospital = await prisma.hospital.findFirst({
      where: {
        id: hospitalId,
        deletedAt: null,
        ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
      },
      select: { id: true },
    });
    if (!hospital) throw notFound('Hospital not found');
    const beds = await prisma.hospitalBed.findMany({ where: { hospitalId } });
    ok(res, beds.map(serializeBed));
  }),
);

// ---------------------------------------------------------------------------
// Hospital admin: ward/bed management
// ---------------------------------------------------------------------------

hospitalsRouter.post(
  '/:id/wards',
  requireAuth,
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({ name: z.string().trim().min(1).max(120), category: z.enum(BED_CATEGORIES), floor: z.string().max(40).optional() }),
      req.body,
    );
    const ward = await prisma.hospitalWard.create({
      data: { hospitalId, name: input.name, category: input.category, floor: input.floor ?? null },
    });
    await audit({ action: 'hospital.ward.create', entity: 'HospitalWard', entityId: ward.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, ward);
  }),
);

hospitalsRouter.post(
  '/:id/beds',
  requireAuth,
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({
        wardId: z.string(),
        label: z.string().trim().min(1).max(60),
        category: z.enum(BED_CATEGORIES),
        state: z.enum(BED_STATES).default('UNKNOWN'),
      }),
      req.body,
    );
    const ward = await prisma.hospitalWard.findFirst({ where: { id: input.wardId, hospitalId } });
    if (!ward) throw notFound('Ward not found for this hospital');
    const bed = await prisma.hospitalBed.create({
      data: { hospitalId, wardId: input.wardId, label: input.label, category: input.category, state: input.state, source: 'MANUAL' },
    });
    await audit({ action: 'hospital.bed.create', entity: 'HospitalBed', entityId: bed.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeBed(bed));
  }),
);

/** Staff correction of a detected bed state — the human-in-the-loop step. */
hospitalsRouter.patch(
  '/:id/beds/:bedId',
  requireAuth,
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    const bedId = routeParam(req, 'bedId');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({ state: z.enum(BED_STATES), note: z.string().max(300).optional() }),
      req.body,
    );

    const bed = await prisma.hospitalBed.findFirst({ where: { id: bedId, hospitalId } });
    if (!bed) throw notFound('Bed not found');

    const [updated] = await prisma.$transaction([
      prisma.hospitalBed.update({
        where: { id: bed.id },
        data: { state: input.state, source: 'MANUAL', confidence: 1, lastVerifiedByStaffId: req.user!.id, lastUpdatedAt: new Date() },
      }),
      prisma.bedStatusHistory.create({
        data: {
          bedId: bed.id,
          hospitalId,
          previousState: bed.state,
          newState: input.state,
          source: 'MANUAL',
          changedByUserId: req.user!.id,
          confidence: 1,
          note: input.note ?? 'Staff verification',
        },
      }),
    ]);

    await audit({ action: 'hospital.bed.correct', entity: 'HospitalBed', entityId: bed.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { from: bed.state, to: input.state }, req });
    eventHub.publish('bed.updated', { hospitalId, bedId: bed.id, state: input.state, source: 'MANUAL' });
    ok(res, serializeBed(updated));
  }),
);

hospitalsRouter.get(
  '/:id/beds/history',
  requireAuth,
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const history = await prisma.bedStatusHistory.findMany({
      where: { hospitalId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    ok(res, history);
  }),
);

/** Hospital admin: register/update an integration (HIS or CCTV) — metadata only. */
hospitalsRouter.post(
  '/:id/integrations',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({
        kind: z.enum(['HIS', 'CCTV']),
        label: z.string().trim().min(1).max(120),
        endpointUrl: z.string().url().optional(),
        credentials: z.string().max(2000).optional(),
      }),
      req.body,
    );

    const integration = await prisma.hospitalIntegration.create({
      data: {
        hospitalId,
        kind: input.kind,
        label: input.label,
        endpointUrl: input.endpointUrl ?? null,
        credentialsEnc: input.credentials ? encryptSecret(input.credentials) : null,
        status: input.endpointUrl ? 'DEGRADED' : 'NOT_CONNECTED',
      },
    });

    await audit({ action: 'hospital.integration.create', entity: 'HospitalIntegration', entityId: integration.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { kind: input.kind }, req });
    ok(res, {
      id: integration.id,
      kind: integration.kind,
      label: integration.label,
      status: integration.status,
      endpointUrl: integration.endpointUrl,
      hasCredentials: Boolean(integration.credentialsEnc),
      // Never return credentials or stream URLs to clients.
    });
  }),
);

hospitalsRouter.post(
  '/:id/cameras',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({
        label: z.string().trim().min(1).max(120),
        wardId: z.string().optional(),
        streamUrl: z.string().min(4).optional(),
        bedZonesConfigured: z.boolean().default(false),
      }),
      req.body,
    );
    const camera = await prisma.cctvCameraConfig.create({
      data: {
        hospitalId,
        wardId: input.wardId ?? null,
        label: input.label,
        streamUrlEnc: input.streamUrl ? encryptSecret(input.streamUrl) : null,
        bedZonesConfigured: input.bedZonesConfigured,
        status: input.streamUrl ? 'DEGRADED' : 'NOT_CONNECTED',
      },
    });
    await audit({ action: 'hospital.camera.create', entity: 'CctvCameraConfig', entityId: camera.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, { id: camera.id, label: camera.label, status: camera.status, bedZonesConfigured: camera.bedZonesConfigured, hasStreamUrl: Boolean(camera.streamUrlEnc) });
  }),
);

// ---------------------------------------------------------------------------
// Hospital admin: staff management
// ---------------------------------------------------------------------------

hospitalsRouter.get(
  '/:id/staff',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const staff = await prisma.hospitalStaff.findMany({
      where: { hospitalId },
      include: { user: { include: { profile: true } } },
      orderBy: { createdAt: 'asc' },
    });
    ok(
      res,
      staff.map((s) => ({
        id: s.id,
        hospitalId: s.hospitalId,
        userId: s.userId,
        role: s.role,
        fullName: s.user.profile?.fullName ?? null,
        email: s.user.email,
        phone: s.user.phone,
        userRole: s.user.role,
        createdAt: s.createdAt.toISOString(),
      })),
    );
  }),
);

hospitalsRouter.post(
  '/:id/staff',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);
    const input = parseOrThrow(
      z.object({ identifier: z.string().trim().min(3), role: z.string().trim().max(40).optional() }),
      req.body,
    );
    const identifier = input.identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
    });
    if (!user) throw notFound('No user found with that email or phone.');

    const existing = await prisma.hospitalStaff.findUnique({
      where: { hospitalId_userId: { hospitalId, userId: user.id } },
    });
    if (existing) throw conflict('This user is already a staff member of this hospital.');

    const membership = await prisma.$transaction(async (tx) => {
      const staff = await tx.hospitalStaff.create({
        data: { hospitalId, userId: user.id, role: input.role ?? 'STAFF' },
      });
      // Promote to staff unless they are already a hospital admin.
      if (user.role !== 'HOSPITAL_ADMIN') {
        await tx.user.update({ where: { id: user.id }, data: { role: 'HOSPITAL_STAFF' } });
      }
      return staff;
    });

    await audit({
      action: 'hospital.staff.create',
      entity: 'HospitalStaff',
      entityId: membership.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { hospitalId, userId: user.id },
      req,
    });
    created(res, {
      id: membership.id,
      hospitalId: membership.hospitalId,
      userId: membership.userId,
      role: membership.role,
    });
  }),
);

hospitalsRouter.delete(
  '/:id/staff/:staffId',
  requireAuth,
  requireRole('HOSPITAL_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    const staffId = routeParam(req, 'staffId');
    await assertHospitalAccess(req.user!.id, req.user!.role, hospitalId);

    const membership = await prisma.hospitalStaff.findFirst({ where: { id: staffId, hospitalId } });
    if (!membership) throw notFound('Staff membership not found.');

    await prisma.hospitalStaff.delete({ where: { id: membership.id } });
    await audit({
      action: 'hospital.staff.remove',
      entity: 'HospitalStaff',
      entityId: membership.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { hospitalId, userId: membership.userId },
      req,
    });
    ok(res, { ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Integrations ingest
// ---------------------------------------------------------------------------

function verifyHmac(rawBody: string, signature: string | undefined, secret: string): boolean {
  if (!secret) return false;
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * HIS/ADT webhook — hospitals push admission/discharge/transfer bed status.
 * Protected by a shared HMAC secret; adapters per hospital can translate their
 * payloads into this canonical shape.
 */
hospitalsRouter.post(
  '/integrations/his/webhook',
  asHandler(async (req, res) => {
    const rawBody = JSON.stringify(req.body);
    const signature = req.headers['x-meda-signature'] as string | undefined;
    if (!env.hisWebhookSecret || !verifyHmac(rawBody, signature, env.hisWebhookSecret)) {
      throw unauthorized('Invalid HIS webhook signature.');
    }

    const payload = parseOrThrow(
      z.object({
        hospitalId: z.string(),
        updates: z
          .array(
            z.object({
              bedLabel: z.string(),
              wardName: z.string().optional(),
              state: z.enum(BED_STATES),
            }),
          )
          .min(1),
      }),
      req.body,
    );

    const hospital = await prisma.hospital.findUnique({ where: { id: payload.hospitalId } });
    if (!hospital) throw notFound('Hospital not found');

    let applied = 0;
    for (const update of payload.updates) {
      const bed = await prisma.hospitalBed.findFirst({
        where: { hospitalId: payload.hospitalId, label: update.bedLabel },
      });
      if (!bed) continue;
      await prisma.$transaction([
        prisma.hospitalBed.update({
          where: { id: bed.id },
          data: { state: update.state, source: 'HIS', confidence: 1, lastUpdatedAt: new Date() },
        }),
        prisma.bedStatusHistory.create({
          data: {
            bedId: bed.id,
            hospitalId: payload.hospitalId,
            previousState: bed.state,
            newState: update.state,
            source: 'HIS',
            confidence: 1,
            note: 'HIS/ADT synchronization',
          },
        }),
      ]);
      applied += 1;
    }

    await prisma.hospital.update({
      where: { id: payload.hospitalId },
      data: { hasLiveBedIntegration: true, bedIntegrationStatus: 'CONNECTED', lastSyncedAt: new Date() },
    });

    eventHub.publish('bed.updated', { hospitalId: payload.hospitalId, applied, source: 'HIS' });
    ok(res, { applied, total: payload.updates.length });
  }),
);

/**
 * CCTV computer-vision ingest — the vision service (edge-deployed) posts
 * occupancy detections. Detections are stored with confidence and flagged for
 * staff verification; they never overwrite a manual/staff-confirmed state.
 */
hospitalsRouter.post(
  '/integrations/cctv/ingest',
  asHandler(async (req, res) => {
    const token = req.headers['x-meda-cctv-token'] as string | undefined;
    if (!env.cctvIngestToken || token !== env.cctvIngestToken) {
      throw unauthorized('Invalid CCTV ingest token.');
    }

    const payload = parseOrThrow(
      z.object({
        hospitalId: z.string(),
        cameraId: z.string().optional(),
        detections: z
          .array(
            z.object({
              bedLabel: z.string(),
              detectedState: z.enum(BED_STATES),
              confidence: z.number().min(0).max(1),
            }),
          )
          .min(1),
      }),
      req.body,
    );

    const CONFIDENCE_THRESHOLD = 0.75;
    let accepted = 0;
    let rejectedLowConfidence = 0;

    for (const detection of payload.detections) {
      if (detection.confidence < CONFIDENCE_THRESHOLD) {
        rejectedLowConfidence += 1;
        continue;
      }
      const bed = await prisma.hospitalBed.findFirst({
        where: { hospitalId: payload.hospitalId, label: detection.bedLabel },
      });
      if (!bed) continue;
      // Never override a staff-confirmed manual state automatically.
      if (bed.source === 'MANUAL' && bed.lastVerifiedByStaffId) continue;

      await prisma.$transaction([
        prisma.hospitalBed.update({
          where: { id: bed.id },
          data: {
            state: detection.detectedState,
            source: 'CCTV_VISION',
            confidence: detection.confidence,
            lastUpdatedAt: new Date(),
          },
        }),
        prisma.bedStatusHistory.create({
          data: {
            bedId: bed.id,
            hospitalId: payload.hospitalId,
            previousState: bed.state,
            newState: detection.detectedState,
            source: 'CCTV_VISION',
            confidence: detection.confidence,
            note: 'Awaiting staff verification',
          },
        }),
      ]);
      accepted += 1;
    }

    if (payload.cameraId) {
      await prisma.cctvCameraConfig.updateMany({
        where: { id: payload.cameraId },
        data: { status: 'CONNECTED' },
      });
    }

    eventHub.publish('bed.updated', { hospitalId: payload.hospitalId, accepted, source: 'CCTV_VISION' });
    ok(res, { accepted, rejectedLowConfidence, threshold: CONFIDENCE_THRESHOLD });
  }),
);
