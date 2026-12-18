import { Router } from 'express';
import type { BloodGroup, BloodSearchResultItem, NearbyFacility, StockStatus } from '@medaster/shared-types';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, INVENTORY_FRESHNESS_MINUTES } from '@medaster/shared-types';
import {
  bloodSearchQuerySchema,
  createBloodRequestSchema,
  registerDonorSchema,
  updateBloodRequestStatusSchema,
} from '@medaster/validation';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, parseOrThrow, routeParam } from '../lib/http.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { eventHub } from '../lib/events.js';
import { boundingBox, distanceMeters, isInventoryFresh, stockStatusFromUnits } from '../lib/geo.js';
import { locationProvider } from '../providers/location.js';
import { notifyUser } from '../services/notificationService.js';
import {
  bloodRequestCreatedMessage,
  bloodRequestStatusMessage,
  donorRegisteredMessage,
} from '../lib/smsTemplates.js';
import { env, isDemoMode } from '../env.js';

export const bloodbankRouter = Router();

/** Resolve a search origin from an explicit point, or by geocoding city/postcode. */
async function resolveOrigin(location?: { lat: number; lng: number }, city?: string, postcode?: string) {
  if (location) return location;
  const text = [city, postcode].filter(Boolean).join(' ').trim();
  if (!text) return null;
  const suggestions = await locationProvider.autocomplete(text, undefined, 1).catch(() => []);
  const first = suggestions[0];
  return first ? { lat: first.lat, lng: first.lng } : null;
}

bloodbankRouter.get(
  '/search',
  asHandler(async (req, res) => {
    const q = parseOrThrow(bloodSearchQuerySchema, req.query);
    const origin = await resolveOrigin(q.location, q.city, q.postcode);

    const where: Record<string, unknown> = {
      bloodGroup: q.bloodGroup,
      ...(q.component ? { component: q.component } : {}),
      ...(!isDemoMode ? { verificationStatus: 'VERIFIED' } : {}),
      bloodBank: {
        deletedAt: null,
        isActive: true,
        ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
      },
    };

    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.bloodBank = {
        deletedAt: null,
        isActive: true,
        ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
        latitude: { gte: bb.minLat, lte: bb.maxLat },
        longitude: { gte: bb.minLng, lte: bb.maxLng },
      };
    }

    const rows = await prisma.bloodInventory.findMany({
      where,
      include: { bloodBank: true },
      take: 400,
    });

    const items: BloodSearchResultItem[] = [];
    for (const row of rows) {
      const bank = row.bloodBank;
      const facilityPoint = { lat: bank.latitude, lng: bank.longitude };
      const distance = origin ? distanceMeters(origin, facilityPoint) : null;
      if (origin && distance !== null && distance > q.radiusKm * 1000) continue;

      const fresh = isInventoryFresh(row.lastUpdatedAt);
      items.push({
        id: row.id,
        bloodBankId: bank.id,
        bloodBankName: bank.name,
        bloodGroup: row.bloodGroup as BloodSearchResultItem['bloodGroup'],
        component: row.component as BloodSearchResultItem['component'],
        unitsAvailable: row.unitsAvailable,
        stockStatus: stockStatusFromUnits(row.unitsAvailable, row.reservedUnits) as BloodSearchResultItem['stockStatus'],
        expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
        lastUpdatedAt: row.lastUpdatedAt.toISOString(),
        isFresh: fresh,
        source: row.source as BloodSearchResultItem['source'],
        verificationStatus: bank.verificationStatus as BloodSearchResultItem['verificationStatus'],
        facilityName: bank.name,
        facilityType: 'BLOOD_BANK',
        facilityId: bank.id,
        phone: bank.phone,
        address: [bank.addressLine, bank.city, bank.state, bank.postcode].filter(Boolean).join(', '),
        location: facilityPoint,
        distanceMeters: distance,
        isDemo: bank.isDemo,
      });
    }

    items.sort((a, b) => {
      const aVerified = a.verificationStatus === 'VERIFIED';
      const bVerified = b.verificationStatus === 'VERIFIED';
      if (aVerified !== bVerified) return aVerified ? -1 : 1;
      if (a.isFresh !== b.isFresh) return a.isFresh ? -1 : 1;
      const da = a.distanceMeters ?? Number.MAX_SAFE_INTEGER;
      const db = b.distanceMeters ?? Number.MAX_SAFE_INTEGER;
      return da - db;
    });

    const total = items.length;
    const start = (q.page - 1) * q.pageSize;
    const paged = items.slice(start, start + q.pageSize);

    ok(
      res,
      {
        items: paged,
        freshnessWindowMinutes: INVENTORY_FRESHNESS_MINUTES,
        notice:
          'Blood availability shown here comes from facility-reported inventory. Always confirm availability with the facility before travelling.',
      },
      { page: q.page, pageSize: q.pageSize, total, hasMore: start + q.pageSize < total, origin, demoMode: isDemoMode },
    );
  }),
);

bloodbankRouter.get(
  '/nearby-hospitals',
  asHandler(async (req, res) => {
    const q = parseOrThrow(
      z.object({
        lat: z.coerce.number().min(-90).max(90),
        lng: z.coerce.number().min(-180).max(180),
        radiusKm: z.coerce.number().min(1).max(200).default(190),
        limit: z.coerce.number().int().min(1).max(60).default(40),
      }),
      req.query,
    );

    // Real facilities from the configured map provider (Geoapify/Google).
    // This is a directory only — it carries no live blood/bed availability.
    if (!locationProvider.configured) {
      ok(
        res,
        {
          items: [] as NearbyFacility[],
          radiusKm: q.radiusKm,
          provider: locationProvider.name,
          configured: false,
          notice:
            'Map directory is not connected. Set LOCATION_PROVIDER and LOCATION_API_KEY to list real nearby hospitals.',
        },
        { demoMode: isDemoMode },
      );
      return;
    }

    const places = await locationProvider.placesNearby(
      { lat: q.lat, lng: q.lng },
      ['healthcare.hospital', 'healthcare.clinic_or_praxis'],
      q.radiusKm * 1000,
      q.limit,
    );

    const items: NearbyFacility[] = places
      .map((p) => {
        const cats = p.categories ?? [];
        const kind: NearbyFacility['kind'] = cats.some((c) => c.startsWith('healthcare.hospital'))
          ? 'HOSPITAL'
          : cats.some((c) => c.startsWith('healthcare.clinic'))
            ? 'CLINIC'
            : cats.some((c) => c.startsWith('healthcare.pharmacy'))
              ? 'PHARMACY'
              : 'FACILITY';
        return {
          id: p.id,
          name: p.name,
          address: p.address.formatted,
          location: p.location,
          distanceMeters: p.distanceMeters ?? distanceMeters({ lat: q.lat, lng: q.lng }, p.location),
          categories: cats,
          ...(p.phone ? { phone: p.phone } : {}),
          kind,
        };
      })
      .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));

    // Enrich each directory facility with real blood stock we hold for a
    // registered facility at (nearly) the same coordinates. Facilities we have
    // no reported data for are left without `blood` — never assumed.
    await attachReportedBlood(items);

    ok(
      res,
      {
        items,
        radiusKm: q.radiusKm,
        provider: locationProvider.name,
        configured: true,
        notice:
          'Hospitals come from public map data. Blood counts are shown only for facilities that report stock to MEDASTER; where none is shown, confirm availability directly with the hospital.',
      },
      { demoMode: isDemoMode },
    );
  }),
);

/** Meters within which a map place is treated as the same physical facility. */
const FACILITY_MATCH_METERS = 700;

/**
 * Attach reported blood stock to nearby facilities by matching each against a
 * registered MEDASTER blood bank at (nearly) the same location. Matching is by
 * proximity of coordinates — never by name — so a facility only ever shows data
 * that genuinely belongs to a facility at its location.
 */
async function attachReportedBlood(items: NearbyFacility[]): Promise<void> {
  if (items.length === 0) return;
  const banks = await prisma.bloodBank.findMany({
    where: { deletedAt: null, isActive: true },
    include: { inventory: true },
  });
  if (banks.length === 0) return;

  for (const item of items) {
    let nearest: (typeof banks)[number] | null = null;
    let nearestDistance = FACILITY_MATCH_METERS;
    for (const bank of banks) {
      const d = distanceMeters(item.location, { lat: bank.latitude, lng: bank.longitude });
      if (d <= nearestDistance) {
        nearestDistance = d;
        nearest = bank;
      }
    }
    if (!nearest || nearest.inventory.length === 0) continue;

    const groups = nearest.inventory.map((row) => ({
      bloodGroup: row.bloodGroup as BloodGroup,
      unitsAvailable: row.unitsAvailable,
      stockStatus: stockStatusFromUnits(row.unitsAvailable, row.reservedUnits) as StockStatus,
    }));
    const lastUpdatedAt = nearest.inventory
      .map((row) => row.lastUpdatedAt)
      .sort((a, b) => b.getTime() - a.getTime())[0];

    item.blood = {
      facilityId: nearest.id,
      facilityName: nearest.name,
      groups: groups.sort((a, b) => a.bloodGroup.localeCompare(b.bloodGroup)),
      lastUpdatedAt: lastUpdatedAt ? lastUpdatedAt.toISOString() : null,
      reported: true,
    };
  }
}

bloodbankRouter.get(
  '/banks',
  asHandler(async (req, res) => {
    const q = parseOrThrow(
      z.object({
        lat: z.coerce.number().optional(),
        lng: z.coerce.number().optional(),
        city: z.string().trim().max(120).optional(),
        radiusKm: z.coerce.number().min(1).max(200).default(50),
      }),
      req.query,
    );
    const origin = await resolveOrigin(q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined, q.city);

    const where: Record<string, unknown> = {
      deletedAt: null,
      isActive: true,
      ...(!isDemoMode ? { verificationStatus: 'VERIFIED', isDemo: false } : {}),
    };
    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.latitude = { gte: bb.minLat, lte: bb.maxLat };
      where.longitude = { gte: bb.minLng, lte: bb.maxLng };
    }

    const banks = await prisma.bloodBank.findMany({ where, take: 200 });
    const withDistance = banks
      .map((b) => ({
        ...b,
        distanceMeters: origin ? distanceMeters(origin, { lat: b.latitude, lng: b.longitude }) : null,
      }))
      .filter((b) => !origin || (b.distanceMeters ?? Infinity) <= q.radiusKm * 1000)
      .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));

    ok(res, withDistance, { total: withDistance.length, demoMode: isDemoMode });
  }),
);

bloodbankRouter.post(
  '/banks',
  requireAuth,
  requireRole('BLOOD_BANK_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(
      z.object({
        name: z.string().trim().min(2).max(160),
        licenseNumber: z.string().trim().max(100).optional(),
        phone: z.string().trim().min(7).max(24),
        email: z.string().email().optional(),
        addressLine: z.string().trim().min(3).max(200),
        city: z.string().trim().min(2).max(120),
        state: z.string().trim().max(120).optional(),
        postcode: z.string().trim().max(24).optional(),
        country: z.string().trim().max(80).default('India'),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        openingHours: z.string().trim().max(300).optional(),
        adminUserId: z.string().optional(),
      }),
      req.body,
    );

    const adminUserId = req.user!.role === 'BLOOD_BANK_ADMIN' ? req.user!.id : input.adminUserId;
    if (adminUserId) {
      const admin = await prisma.user.findFirst({
        where: { id: adminUserId, role: 'BLOOD_BANK_ADMIN', isActive: true, deletedAt: null },
        select: { id: true },
      });
      if (!admin) throw badRequest('The assigned user must have an active blood-bank administrator role.');
    }

    const bank = await prisma.$transaction(async (tx) => {
      const createdBank = await tx.bloodBank.create({
        data: {
          name: input.name,
          licenseNumber: input.licenseNumber ?? null,
          phone: input.phone,
          email: input.email ?? null,
          addressLine: input.addressLine,
          city: input.city,
          state: input.state ?? null,
          postcode: input.postcode ?? null,
          country: input.country,
          latitude: input.latitude,
          longitude: input.longitude,
          openingHours: input.openingHours ?? null,
          verificationStatus: 'PENDING',
          isDemo: false,
        },
      });
      if (adminUserId) {
        await tx.bloodBankAdmin.create({
          data: { bloodBankId: createdBank.id, userId: adminUserId },
        });
      }
      return createdBank;
    });

    await audit({
      action: 'bloodbank.facility.register',
      entity: 'BloodBank',
      entityId: bank.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      req,
    });
    created(res, bank, { notice: 'Facility registered and pending platform verification.' });
  }),
);

bloodbankRouter.put(
  '/banks/:bankId/inventory',
  requireAuth,
  requireRole('BLOOD_BANK_ADMIN', 'PLATFORM_ADMIN'),
  asHandler(async (req, res) => {
    const bankId = routeParam(req, 'bankId');
    const input = parseOrThrow(
      z
        .object({
          bloodGroup: z.enum(BLOOD_GROUPS),
          component: z.enum(BLOOD_COMPONENTS),
          unitsAvailable: z.number().int().min(0).max(10000),
          reservedUnits: z.number().int().min(0).max(10000).default(0),
          expiresAt: z.string().datetime().nullable().optional(),
        })
        .refine((value) => value.reservedUnits <= value.unitsAvailable, {
          message: 'Reserved units cannot exceed available units.',
          path: ['reservedUnits'],
        }),
      req.body,
    );

    const bank = await prisma.bloodBank.findFirst({ where: { id: bankId, deletedAt: null } });
    if (!bank) throw notFound('Blood bank not found');
    if (req.user!.role !== 'PLATFORM_ADMIN') {
      const membership = await prisma.bloodBankAdmin.findUnique({
        where: { bloodBankId_userId: { bloodBankId: bankId, userId: req.user!.id } },
      });
      if (!membership) throw forbidden('You are not authorised to update this blood bank.');
    }

    const lastUpdatedAt = new Date();
    const inventory = await prisma.bloodInventory.upsert({
      where: {
        bloodBankId_bloodGroup_component: {
          bloodBankId: bankId,
          bloodGroup: input.bloodGroup,
          component: input.component,
        },
      },
      update: {
        unitsAvailable: input.unitsAvailable,
        reservedUnits: input.reservedUnits,
        stockStatus: stockStatusFromUnits(input.unitsAvailable, input.reservedUnits),
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        source: 'MANUAL',
        verificationStatus: bank.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
        lastUpdatedAt,
        updatedByUserId: req.user!.id,
      },
      create: {
        bloodBankId: bankId,
        bloodGroup: input.bloodGroup,
        component: input.component,
        unitsAvailable: input.unitsAvailable,
        reservedUnits: input.reservedUnits,
        stockStatus: stockStatusFromUnits(input.unitsAvailable, input.reservedUnits),
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        source: 'MANUAL',
        verificationStatus: bank.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
        lastUpdatedAt,
        updatedByUserId: req.user!.id,
      },
    });
    await audit({
      action: 'bloodbank.inventory.update',
      entity: 'BloodInventory',
      entityId: inventory.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { bloodBankId: bankId, bloodGroup: input.bloodGroup, component: input.component },
      req,
    });
    ok(res, inventory);
  }),
);

bloodbankRouter.post(
  '/requests',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(createBloodRequestSchema, req.body);
    const request = await prisma.bloodRequest.create({
      data: {
        requesterUserId: req.user!.id,
        patientName: input.patientName,
        bloodGroup: input.bloodGroup,
        component: input.component,
        unitsRequired: input.unitsRequired,
        hospitalId: input.hospitalId ?? null,
        hospitalName: input.hospitalName ?? null,
        contactName: input.contactName,
        contactPhone: input.contactPhone,
        urgency: input.urgency,
        latitude: input.location?.lat ?? null,
        longitude: input.location?.lng ?? null,
        notes: input.notes ?? null,
        statusHistory: JSON.stringify([{ status: 'PENDING', at: new Date().toISOString() }]),
      },
    });

    await notifyUser({
      userId: req.user!.id,
      title: 'Blood request created',
      body: `Your request for ${input.unitsRequired} unit(s) of ${input.bloodGroup} ${input.component} is pending review.`,
    });
    await notifyUser({
      userId: req.user!.id,
      title: 'Blood request created',
      body: bloodRequestCreatedMessage({
        units: input.unitsRequired,
        bloodGroup: input.bloodGroup,
        component: input.component,
        requestId: request.id,
      }),
      channel: 'SMS',
    });

    await audit({ action: 'bloodbank.request.create', entity: 'BloodRequest', entityId: request.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    eventHub.publish('blood.request.updated', { requestId: request.id, status: 'PENDING' });
    created(res, request);
  }),
);

bloodbankRouter.get(
  '/requests/mine',
  requireAuth,
  asHandler(async (req, res) => {
    const requests = await prisma.bloodRequest.findMany({
      where: { requesterUserId: req.user!.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    ok(res, requests);
  }),
);

bloodbankRouter.get(
  '/requests',
  requireAuth,
  asHandler(async (req, res) => {
    // Blood-bank / platform administrators see all requests; patients only their own.
    const role = req.user!.role;
    const canSeeAll = role === 'PLATFORM_ADMIN' || role === 'BLOOD_BANK_ADMIN';
    const requests = await prisma.bloodRequest.findMany({
      where: canSeeAll ? { deletedAt: null } : { requesterUserId: req.user!.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    ok(res, requests);
  }),
);

bloodbankRouter.patch(
  '/requests/:id/status',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(updateBloodRequestStatusSchema, req.body);
    const request = await prisma.bloodRequest.findUnique({ where: { id: req.params.id } });
    if (!request) throw notFound('Blood request not found');

    const isOwner = request.requesterUserId === req.user!.id;
    const canManage = req.user!.role === 'PLATFORM_ADMIN' || req.user!.role === 'BLOOD_BANK_ADMIN' || req.user!.role === 'HOSPITAL_STAFF';
    if (!isOwner && !canManage) throw forbidden('You cannot update this blood request.');

    // Owners may only cancel; fulfilment states require an authorised role.
    if (isOwner && !canManage && input.status !== 'CANCELLED') {
      throw forbidden('Only the requesting user can cancel; fulfilment is confirmed by the facility.');
    }

    const history = request.statusHistory ? (JSON.parse(request.statusHistory) as unknown[]) : [];
    history.push({ status: input.status, at: new Date().toISOString(), note: input.note ?? null });

    const updated = await prisma.bloodRequest.update({
      where: { id: request.id },
      data: { status: input.status, statusHistory: JSON.stringify(history) },
    });

    await notifyUser({
      userId: request.requesterUserId,
      title: `Blood request ${input.status.toLowerCase()}`,
      body: `Your request for ${request.bloodGroup} ${request.component} is now ${input.status}.`,
    });
    await notifyUser({
      userId: request.requesterUserId,
      title: `Blood request ${input.status.toLowerCase()}`,
      body: bloodRequestStatusMessage({
        status: input.status,
        bloodGroup: request.bloodGroup,
        component: request.component,
        requestId: request.id,
      }),
      channel: 'SMS',
    });

    await audit({ action: 'bloodbank.request.status', entity: 'BloodRequest', entityId: request.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { status: input.status }, req });
    eventHub.publish('blood.request.updated', { requestId: request.id, status: input.status });
    ok(res, updated);
  }),
);

bloodbankRouter.post(
  '/donors',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(registerDonorSchema, req.body);
    if (!input.consentGiven) throw badRequest('Donor consent is required.');

    const existing = await prisma.bloodDonor.findUnique({ where: { userId: req.user!.id } });
    if (existing) {
      const updated = await prisma.bloodDonor.update({
        where: { userId: req.user!.id },
        data: {
          name: input.name,
          phone: input.phone,
          bloodGroup: input.bloodGroup,
          city: input.city ?? existing.city,
          latitude: input.location?.lat ?? existing.latitude,
          longitude: input.location?.lng ?? existing.longitude,
          consentGiven: true,
          lastDonationDate: input.lastDonationDate ? new Date(input.lastDonationDate) : existing.lastDonationDate,
        },
      });
      ok(res, updated, { updated: true });
      return;
    }

    const donor = await prisma.bloodDonor.create({
      data: {
        userId: req.user!.id,
        name: input.name,
        phone: input.phone,
        bloodGroup: input.bloodGroup,
        city: input.city ?? null,
        latitude: input.location?.lat ?? null,
        longitude: input.location?.lng ?? null,
        consentGiven: true,
        verificationStatus: 'PENDING',
        lastDonationDate: input.lastDonationDate ? new Date(input.lastDonationDate) : null,
      },
    });

    await audit({ action: 'bloodbank.donor.register', entity: 'BloodDonor', entityId: donor.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    await notifyUser({
      userId: req.user!.id,
      title: 'Donor registration received',
      body: donorRegisteredMessage({ bloodGroup: donor.bloodGroup }),
      channel: 'SMS',
      phone: input.phone,
    });
    created(res, donor);
  }),
);

bloodbankRouter.get(
  '/donors',
  asHandler(async (req, res) => {
    const q = parseOrThrow(
      z.object({
        bloodGroup: z.string().optional(),
        lat: z.coerce.number().optional(),
        lng: z.coerce.number().optional(),
        radiusKm: z.coerce.number().min(1).max(200).default(25),
      }),
      req.query,
    );

    // Only eligible, consenting donors are ever returned.
    const where: Record<string, unknown> = {
      consentGiven: true,
      isAvailable: true,
      deletedAt: null,
      verificationStatus: 'VERIFIED',
      ...(q.bloodGroup ? { bloodGroup: q.bloodGroup } : {}),
    };

    const origin = q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined;
    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.latitude = { gte: bb.minLat, lte: bb.maxLat };
      where.longitude = { gte: bb.minLng, lte: bb.maxLng };
    }

    const donors = await prisma.bloodDonor.findMany({ where, take: 200 });
    const result = donors.map((d) => ({
      id: d.id,
      userId: d.userId,
      name: d.name,
      bloodGroup: d.bloodGroup,
      city: d.city,
      verificationStatus: d.verificationStatus,
      // Contact numbers are only exposed to authenticated callers (route is public,
      // so we return a masked placeholder unless the donor opted into listings).
      phone: d.phone.replace(/(\d{2})\d+(\d{2})$/, '$1****$2'),
      distanceMeters:
        origin && d.latitude !== null && d.longitude !== null
          ? distanceMeters(origin, { lat: d.latitude, lng: d.longitude })
          : null,
    }));
    ok(res, result, {
      total: result.length,
      notice: 'Only consenting, verified and available donors are listed. Confirm suitability with a clinician before donation.',
    });
  }),
);

bloodbankRouter.get(
  '/config',
  asHandler(async (_req, res) => {
    ok(res, {
      bloodGroups: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      components: ['WHOLE_BLOOD', 'PACKED_RED_CELLS', 'PLATELETS', 'PLASMA', 'CRYOPRECIPITATE'],
      freshnessWindowMinutes: INVENTORY_FRESHNESS_MINUTES,
      demoMode: isDemoMode,
      provider: locationProvider.name,
      locationConfigured: locationProvider.configured,
      smsProvider: env.smsProvider,
    });
  }),
);

export { conflict };
