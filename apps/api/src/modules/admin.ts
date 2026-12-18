import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { ok, paginationMeta, parseOrThrow, routeParam } from '../lib/http.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { listQuerySchema } from '@medaster/validation';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { env, isDemoMode } from '../env.js';
import { locationProvider } from '../providers/location.js';
import { aiProvider } from '../providers/ai.js';
import { smsProvider } from '../providers/sms.js';
import { serializeUser } from './auth.js';
import { serializeEmergencyEvent } from './emergency.js';
import { getPlatformIntegrationStatuses } from '../lib/integrationStatus.js';
import { storage } from '../providers/storage.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requirePermission('VIEW_PLATFORM_ANALYTICS'));

adminRouter.patch(
  '/users/:id/role',
  asHandler(async (req, res) => {
    const userId = routeParam(req, 'id');
    const input = parseOrThrow(
      z.object({ role: z.enum(['PATIENT', 'DONOR', 'HOSPITAL_ADMIN', 'BLOOD_BANK_ADMIN']) }),
      req.body,
    );
    const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw notFound('User not found');
    const updated = await prisma.user.update({ where: { id: userId }, data: { role: input.role } });
    await audit({
      action: 'admin.user.role',
      entity: 'User',
      entityId: userId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { from: user.role, to: input.role },
      req,
    });
    ok(res, serializeUser(updated));
  }),
);

adminRouter.patch(
  '/hospitals/:id/verification',
  asHandler(async (req, res) => {
    const hospitalId = routeParam(req, 'id');
    const input = parseOrThrow(z.object({ status: z.enum(['VERIFIED', 'REJECTED']) }), req.body);
    const hospital = await prisma.hospital.findFirst({ where: { id: hospitalId, deletedAt: null } });
    if (!hospital) throw notFound('Hospital not found');
    const updated = await prisma.hospital.update({
      where: { id: hospitalId },
      data: { verificationStatus: input.status },
    });
    await audit({
      action: 'admin.hospital.verification',
      entity: 'Hospital',
      entityId: hospitalId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { from: hospital.verificationStatus, to: input.status },
      req,
    });
    ok(res, { id: updated.id, verificationStatus: updated.verificationStatus });
  }),
);

adminRouter.patch(
  '/bloodbanks/:id/verification',
  asHandler(async (req, res) => {
    const bloodBankId = routeParam(req, 'id');
    const input = parseOrThrow(z.object({ status: z.enum(['VERIFIED', 'REJECTED']) }), req.body);
    const bank = await prisma.bloodBank.findFirst({ where: { id: bloodBankId, deletedAt: null } });
    if (!bank) throw notFound('Blood bank not found');
    const updated = await prisma.$transaction(async (tx) => {
      const verifiedBank = await tx.bloodBank.update({
        where: { id: bloodBankId },
        data: { verificationStatus: input.status, isActive: input.status === 'VERIFIED' },
      });
      await tx.bloodInventory.updateMany({
        where: { bloodBankId },
        data: { verificationStatus: input.status },
      });
      return verifiedBank;
    });
    await audit({
      action: 'admin.bloodbank.verification',
      entity: 'BloodBank',
      entityId: bloodBankId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { from: bank.verificationStatus, to: input.status },
      req,
    });
    ok(res, { id: updated.id, verificationStatus: updated.verificationStatus, isActive: updated.isActive });
  }),
);

adminRouter.patch(
  '/donors/:id/verification',
  asHandler(async (req, res) => {
    const donorId = routeParam(req, 'id');
    const input = parseOrThrow(z.object({ status: z.enum(['VERIFIED', 'REJECTED']) }), req.body);
    const donor = await prisma.bloodDonor.findFirst({
      where: { id: donorId, deletedAt: null },
      include: { user: { select: { phone: true, isPhoneVerified: true } } },
    });
    if (!donor) throw notFound('Donor not found');
    if (
      input.status === 'VERIFIED' &&
      (!donor.consentGiven || !donor.isAvailable || !donor.user?.isPhoneVerified || donor.user.phone !== donor.phone)
    ) {
      throw badRequest('Donor consent, availability, and a matching verified phone are required.');
    }
    const updated = await prisma.bloodDonor.update({
      where: { id: donorId },
      data: {
        verificationStatus: input.status,
        ...(input.status === 'REJECTED' ? { isAvailable: false } : {}),
      },
    });
    await audit({
      action: 'admin.donor.verification',
      entity: 'BloodDonor',
      entityId: donorId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { from: donor.verificationStatus, to: input.status },
      req,
    });
    ok(res, { id: updated.id, verificationStatus: updated.verificationStatus, isAvailable: updated.isAvailable });
  }),
);

adminRouter.get(
  '/overview',
  asHandler(async (_req, res) => {
    const [
      users,
      hospitals,
      bloodBanks,
      donors,
      emergencyEvents,
      bloodRequests,
      aiConversations,
      recentEmergency,
      recentRequests,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.hospital.count({ where: { deletedAt: null } }),
      prisma.bloodBank.count({ where: { deletedAt: null } }),
      prisma.bloodDonor.count({ where: { deletedAt: null } }),
      prisma.emergencyEvent.count(),
      prisma.bloodRequest.count({ where: { deletedAt: null } }),
      prisma.aiConversation.count({ where: { deletedAt: null } }),
      prisma.emergencyEvent.findMany({ include: { notifications: true }, orderBy: { detectedAt: 'desc' }, take: 5 }),
      prisma.bloodRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);

    ok(res, {
      counts: { users, hospitals, bloodBanks, donors, emergencyEvents, bloodRequests, aiConversations },
      integrations: {
        ...getPlatformIntegrationStatuses({
          locationConfigured: locationProvider.configured,
          aiConfigured: aiProvider.configured,
          aiProvider: aiProvider.name,
          smsConfigured: smsProvider.configured,
          smsProvider: smsProvider.name,
          redisConfigured: Boolean(env.redisUrl),
        }),
      },
      recentEmergencyEvents: recentEmergency.map((e) => serializeEmergencyEvent(e)),
      recentBloodRequests: recentRequests,
    }, { mode: env.mode, demoMode: isDemoMode });
  }),
);

adminRouter.get(
  '/users',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const where = q.search
      ? {
          OR: [
            { email: { contains: q.search } },
            { phone: { contains: q.search } },
            { profile: { fullName: { contains: q.search } } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: { profile: true },
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.user.count({ where }),
    ]);
    ok(res, {
      items: items.map((u) => ({ ...serializeUser(u), fullName: u.profile?.fullName ?? null })),
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/emergency-events',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const [items, total] = await Promise.all([
      prisma.emergencyEvent.findMany({
        include: { notifications: true },
        orderBy: { detectedAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.emergencyEvent.count(),
    ]);
    ok(res, { items: items.map((e) => serializeEmergencyEvent(e)), ...paginationMeta(q.page, q.pageSize, total) });
  }),
);

adminRouter.get(
  '/blood-requests',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const [items, total] = await Promise.all([
      prisma.bloodRequest.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.bloodRequest.count({ where: { deletedAt: null } }),
    ]);
    ok(res, { items, ...paginationMeta(q.page, q.pageSize, total) });
  }),
);

adminRouter.get(
  '/hospitals',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const [items, total] = await Promise.all([
      prisma.hospital.findMany({
        include: { beds: true, integrations: true },
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.hospital.count(),
    ]);
    ok(res, {
      items: items.map((h) => ({
        id: h.id,
        name: h.name,
        city: h.city,
        verificationStatus: h.verificationStatus,
        isDemo: h.isDemo,
        bedIntegrationStatus: h.bedIntegrationStatus,
        hasLiveBedIntegration: h.hasLiveBedIntegration,
        lastSyncedAt: h.lastSyncedAt ? h.lastSyncedAt.toISOString() : null,
        bedCount: h.beds.length,
        connectedIntegrations: h.integrations.filter((i) => i.status === 'CONNECTED').length,
      })),
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/audit-logs',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.auditLog.count(),
    ]);
    ok(res, { items, ...paginationMeta(q.page, q.pageSize, total) });
  }),
);

/** Integration health for the admin "system status" panel. */
adminRouter.get(
  '/integration-health',
  asHandler(async (_req, res) => {
    const integrations = await prisma.hospitalIntegration.findMany({ take: 200 });
    const cameras = await prisma.cctvCameraConfig.findMany({ take: 200 });
    ok(res, {
      platform: {
        location: { provider: locationProvider.name, configured: locationProvider.configured },
        ai: { provider: aiProvider.name, configured: aiProvider.configured && aiProvider.name !== 'mock' },
        sms: { provider: smsProvider.name, configured: smsProvider.configured },
        storage: { provider: storage.name, configured: true },
        integrations: getPlatformIntegrationStatuses({
          locationConfigured: locationProvider.configured,
          aiConfigured: aiProvider.configured,
          aiProvider: aiProvider.name,
          smsConfigured: smsProvider.configured,
          smsProvider: smsProvider.name,
          redisConfigured: Boolean(env.redisUrl),
        }),
        mode: env.mode,
      },
      hospitalIntegrations: integrations.map((i) => ({ id: i.id, hospitalId: i.hospitalId, kind: i.kind, status: i.status, lastSyncAt: i.lastSyncAt?.toISOString() ?? null })),
      cameras: cameras.map((c) => ({ id: c.id, hospitalId: c.hospitalId, label: c.label, status: c.status, bedZonesConfigured: c.bedZonesConfigured })),
    });
  }),
);

adminRouter.get(
  '/bloodbanks',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const where = q.search
      ? {
          OR: [
            { name: { contains: q.search } },
            { city: { contains: q.search } },
            { phone: { contains: q.search } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      prisma.bloodBank.findMany({
        where,
        include: { _count: { select: { inventory: true } } },
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.bloodBank.count({ where }),
    ]);
    ok(res, {
      items: items.map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        state: b.state,
        phone: b.phone,
        email: b.email,
        verificationStatus: b.verificationStatus,
        isActive: b.isActive,
        isDemo: b.isDemo,
        inventoryItems: b._count.inventory,
        createdAt: b.createdAt.toISOString(),
      })),
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/donors',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const where = {
      deletedAt: null,
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search } },
              { phone: { contains: q.search } },
              { city: { contains: q.search } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.bloodDonor.findMany({
        where,
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.bloodDonor.count({ where }),
    ]);
    ok(res, { items, ...paginationMeta(q.page, q.pageSize, total) });
  }),
);

adminRouter.get(
  '/blood-inventory',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema.extend({ bloodGroup: z.string().optional() }), req.query);
    const where = {
      ...(q.bloodGroup ? { bloodGroup: q.bloodGroup } : {}),
      ...(q.search ? { bloodBank: { name: { contains: q.search } } } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.bloodInventory.findMany({
        where,
        include: { bloodBank: { select: { name: true } } },
        orderBy: { lastUpdatedAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.bloodInventory.count({ where }),
    ]);
    ok(res, {
      items: items.map((row) => ({
        id: row.id,
        bloodBankId: row.bloodBankId,
        bloodBankName: row.bloodBank.name,
        bloodGroup: row.bloodGroup,
        component: row.component,
        unitsAvailable: row.unitsAvailable,
        reservedUnits: row.reservedUnits,
        stockStatus: row.stockStatus,
        source: row.source,
        verificationStatus: row.verificationStatus,
        expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
        lastUpdatedAt: row.lastUpdatedAt.toISOString(),
      })),
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/sms-logs',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const where = {
      channel: 'SMS',
      ...(q.search ? { recipient: { contains: q.search } } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.emergencyNotification.findMany({
        where,
        include: {
          emergencyEvent: {
            select: { id: true, userId: true, triggerType: true, status: true, isTest: true, detectedAt: true },
          },
        },
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.emergencyNotification.count({ where }),
    ]);
    ok(res, {
      items: items.map((n) => ({
        id: n.id,
        emergencyEventId: n.emergencyEventId,
        recipient: n.recipient,
        status: n.status,
        retryCount: n.retryCount,
        providerName: n.providerName,
        providerMessageId: n.providerMessageId,
        error: n.error,
        sentAt: n.sentAt ? n.sentAt.toISOString() : null,
        deliveredAt: n.deliveredAt ? n.deliveredAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
        event: {
          id: n.emergencyEvent.id,
          userId: n.emergencyEvent.userId,
          triggerType: n.emergencyEvent.triggerType,
          status: n.emergencyEvent.status,
          isTest: n.emergencyEvent.isTest,
          detectedAt: n.emergencyEvent.detectedAt.toISOString(),
        },
      })),
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/ai-logs',
  asHandler(async (req, res) => {
    const q = parseOrThrow(listQuerySchema, req.query);
    const where = { OR: [{ errorMessage: { not: null } }, { role: 'ASSISTANT' }] };
    const [items, total, assistantCount, errorCount] = await Promise.all([
      prisma.aiMessage.findMany({
        where,
        include: {
          conversation: {
            include: { user: { select: { id: true, email: true, phone: true } } },
          },
        },
        orderBy: { createdAt: q.sortDir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.aiMessage.count({ where }),
      prisma.aiMessage.count({ where: { role: 'ASSISTANT' } }),
      prisma.aiMessage.count({ where: { errorMessage: { not: null } } }),
    ]);
    ok(res, {
      items: items.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        role: m.role,
        kind: m.kind,
        content: m.content,
        provider: m.provider,
        model: m.model,
        tokenUsage: m.tokenUsage,
        errorMessage: m.errorMessage,
        createdAt: m.createdAt.toISOString(),
        conversation: {
          id: m.conversation.id,
          title: m.conversation.title,
          userId: m.conversation.userId,
          user: {
            id: m.conversation.user.id,
            email: m.conversation.user.email,
            phone: m.conversation.user.phone,
          },
        },
      })),
      counts: { assistant: assistantCount, errors: errorCount, total },
      ...paginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminRouter.get(
  '/bed-monitoring',
  asHandler(async (_req, res) => {
    const hospitals = await prisma.hospital.findMany({
      where: { deletedAt: null },
      include: { beds: true },
      orderBy: { name: 'asc' },
      take: 500,
    });

    const byState = new Map<string, { state: string; hospitals: number; beds: number; available: number }>();
    const byCategory = new Map<string, { category: string; total: number; available: number }>();

    const items = hospitals.map((h) => {
      const stateKey = h.state ?? 'UNKNOWN';
      const stateEntry = byState.get(stateKey) ?? { state: stateKey, hospitals: 0, beds: 0, available: 0 };
      stateEntry.hospitals += 1;
      stateEntry.beds += h.beds.length;
      stateEntry.available += h.beds.filter((b) => b.state === 'AVAILABLE').length;
      byState.set(stateKey, stateEntry);

      for (const bed of h.beds) {
        const catEntry = byCategory.get(bed.category) ?? { category: bed.category, total: 0, available: 0 };
        catEntry.total += 1;
        if (bed.state === 'AVAILABLE') catEntry.available += 1;
        byCategory.set(bed.category, catEntry);
      }

      return {
        id: h.id,
        name: h.name,
        city: h.city,
        state: h.state,
        bedIntegrationStatus: h.bedIntegrationStatus,
        hasLiveBedIntegration: h.hasLiveBedIntegration,
        lastSyncedAt: h.lastSyncedAt ? h.lastSyncedAt.toISOString() : null,
        bedCount: h.beds.length,
        availableBeds: h.beds.filter((b) => b.state === 'AVAILABLE').length,
      };
    });

    ok(res, {
      items,
      byState: [...byState.values()],
      byCategory: [...byCategory.values()],
      totals: { hospitals: items.length, beds: items.reduce((sum, item) => sum + item.bedCount, 0) },
    });
  }),
);

adminRouter.get(
  '/system-config',
  asHandler(async (_req, res) => {
    const settings = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    ok(
      res,
      {
        settings: settings.map((s) => ({ key: s.key, value: s.value, updatedAt: s.updatedAt.toISOString() })),
        mode: env.mode,
      },
      { demoMode: isDemoMode },
    );
  }),
);

// Router-level guard already requires VIEW_PLATFORM_ANALYTICS; chain the extra permission here.
adminRouter.put(
  '/system-config',
  requirePermission('MANAGE_PLATFORMS_SETTINGS'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(
      z.object({ key: z.string().trim().min(1).max(120), value: z.string().max(4000) }),
      req.body,
    );
    const setting = await prisma.platformSetting.upsert({
      where: { key: input.key },
      create: { key: input.key, value: input.value },
      update: { value: input.value },
    });
    await audit({
      action: 'admin.system-config.update',
      entity: 'PlatformSetting',
      entityId: setting.key,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { key: input.key },
      req,
    });
    ok(res, { key: setting.key, value: setting.value, updatedAt: setting.updatedAt.toISOString() });
  }),
);

/** Escape a value for a CSV cell (quotes, commas, newlines). */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = value instanceof Date ? value.toISOString() : String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) lines.push(row.map(csvCell).join(','));
  return `${lines.join('\n')}\n`;
}

adminRouter.get(
  '/export',
  asHandler(async (req, res) => {
    const { resource } = parseOrThrow(
      z.object({
        resource: z.enum([
          'users',
          'hospitals',
          'bloodbanks',
          'donors',
          'blood-requests',
          'emergency-events',
        ]),
      }),
      req.query,
    );
    const LIMIT = 5000;
    let headers: string[] = [];
    let rows: unknown[][] = [];

    switch (resource) {
      case 'users': {
        const users = await prisma.user.findMany({
          include: { profile: true },
          orderBy: { createdAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'email', 'phone', 'role', 'isActive', 'fullName', 'createdAt'];
        rows = users.map((u) => [
          u.id,
          u.email,
          u.phone,
          u.role,
          u.isActive,
          u.profile?.fullName ?? '',
          u.createdAt,
        ]);
        break;
      }
      case 'hospitals': {
        const hospitals = await prisma.hospital.findMany({
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'name', 'city', 'state', 'phone', 'verificationStatus', 'isDemo', 'createdAt'];
        rows = hospitals.map((h) => [
          h.id,
          h.name,
          h.city,
          h.state,
          h.phone,
          h.verificationStatus,
          h.isDemo,
          h.createdAt,
        ]);
        break;
      }
      case 'bloodbanks': {
        const banks = await prisma.bloodBank.findMany({
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'name', 'city', 'state', 'phone', 'verificationStatus', 'isActive', 'createdAt'];
        rows = banks.map((b) => [
          b.id,
          b.name,
          b.city,
          b.state,
          b.phone,
          b.verificationStatus,
          b.isActive,
          b.createdAt,
        ]);
        break;
      }
      case 'donors': {
        const donors = await prisma.bloodDonor.findMany({
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'name', 'phone', 'bloodGroup', 'city', 'verificationStatus', 'isAvailable', 'createdAt'];
        rows = donors.map((d) => [
          d.id,
          d.name,
          d.phone,
          d.bloodGroup,
          d.city,
          d.verificationStatus,
          d.isAvailable,
          d.createdAt,
        ]);
        break;
      }
      case 'blood-requests': {
        const requests = await prisma.bloodRequest.findMany({
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'patientName', 'bloodGroup', 'component', 'unitsRequired', 'status', 'urgency', 'contactPhone', 'createdAt'];
        rows = requests.map((r) => [
          r.id,
          r.patientName,
          r.bloodGroup,
          r.component,
          r.unitsRequired,
          r.status,
          r.urgency,
          r.contactPhone,
          r.createdAt,
        ]);
        break;
      }
      case 'emergency-events': {
        const events = await prisma.emergencyEvent.findMany({
          orderBy: { detectedAt: 'desc' },
          take: LIMIT,
        });
        headers = ['id', 'userId', 'triggerType', 'status', 'isTest', 'detectedAt', 'resolvedAddress'];
        rows = events.map((e) => [
          e.id,
          e.userId,
          e.triggerType,
          e.status,
          e.isTest,
          e.detectedAt,
          e.resolvedAddress,
        ]);
        break;
      }
    }

    res.type('text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="meda-${resource}.csv"`);
    res.send(toCsv(headers, rows));
  }),
);
