import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import type {
  Consent as ConsentRecordRow,
  EmergencyHealthId as HealthIdRow,
  FamilyMember as FamilyMemberRow,
  HealthTimelineEvent as TimelineRow,
  MedicineReminder as ReminderRow,
} from '@prisma/client';
import type {
  BloodGroup,
  ConsentRecord,
  EmergencyHealthId,
  FamilyMember,
  Gender,
  HealthTimelineEvent,
  MedicineReminder,
  PublicEmergencyHealthId,
} from '@medaster/shared-types';
import {
  consentUpdateSchema,
  createFamilyMemberSchema,
  emergencyHealthIdSchema,
  logTimelineEventSchema,
  timelineQuerySchema,
  upsertReminderSchema,
} from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, paginationMeta, parseOrThrow, routeParam } from '../lib/http.js';
import { forbidden, notFound } from '../lib/errors.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { parseJson, parseJsonArray } from '../lib/provenance.js';
import { sha256 } from '../lib/auth.js';

export const familyRouter = Router();
export const healthIdRouter = Router();

// ---------------------------------------------------------------------------
// Serializers
// ---------------------------------------------------------------------------

function serializeMember(m: FamilyMemberRow): FamilyMember {
  return {
    id: m.id,
    ownerUserId: m.ownerUserId,
    linkedUserId: m.linkedUserId,
    fullName: m.fullName,
    relation: m.relation as FamilyMember['relation'],
    dateOfBirth: m.dateOfBirth?.toISOString() ?? null,
    gender: (m.gender as Gender | null) ?? null,
    bloodGroup: (m.bloodGroup as BloodGroup | null) ?? null,
    identityMasked: m.identityMasked,
    allergies: parseJsonArray(m.allergiesJson),
    conditions: parseJsonArray(m.conditionsJson),
    emergencyContactPhone: m.emergencyContactPhone,
    avatarUrl: m.avatarUrl,
    consentVersion: m.consentVersion,
    consentedAt: m.consentedAt?.toISOString() ?? null,
    isActive: m.isActive,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function serializeReminder(r: ReminderRow): MedicineReminder {
  return {
    id: r.id,
    userId: r.userId,
    familyMemberId: r.familyMemberId,
    medicineName: r.medicineName,
    dosage: r.dosage,
    instructions: r.instructions,
    frequency: r.frequency as MedicineReminder['frequency'],
    times: parseJsonArray(r.timesJson),
    daysOfWeek: (parseJson<number[]>(r.daysOfWeekJson) ?? []).map(Number),
    startDate: r.startDate.toISOString(),
    endDate: r.endDate?.toISOString() ?? null,
    isActive: r.isActive,
    lastTakenAt: r.lastTakenAt?.toISOString() ?? null,
    lastNotifiedAt: r.lastNotifiedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function serializeTimeline(e: TimelineRow): HealthTimelineEvent {
  return {
    id: e.id,
    userId: e.userId,
    familyMemberId: e.familyMemberId,
    kind: e.kind as HealthTimelineEvent['kind'],
    title: e.title,
    summary: e.summary,
    occurredAt: e.occurredAt.toISOString(),
    sourceType: e.sourceType,
    sourceId: e.sourceId,
    data: parseJson<Record<string, unknown>>(e.dataJson),
    createdAt: e.createdAt.toISOString(),
  };
}

function serializeHealthId(h: HealthIdRow): EmergencyHealthId {
  return {
    id: h.id,
    userId: h.userId,
    publicToken: h.publicToken,
    bloodGroup: (h.bloodGroup as BloodGroup | null) ?? null,
    allergies: parseJsonArray(h.allergiesJson),
    conditions: parseJsonArray(h.conditionsJson),
    medications: parseJsonArray(h.medicationsJson),
    organDonor: h.organDonor,
    contacts: parseJson<EmergencyHealthId['contacts']>(h.contactsJson) ?? [],
    isActive: h.isActive,
    pinRequired: Boolean(h.accessPin),
    expiresAt: h.expiresAt?.toISOString() ?? null,
    lastAccessedAt: h.lastAccessedAt?.toISOString() ?? null,
    updatedAt: h.updatedAt.toISOString(),
  };
}

function serializeConsent(c: ConsentRecordRow): ConsentRecord {
  return {
    id: c.id,
    userId: c.userId,
    scope: c.scope as ConsentRecord['scope'],
    granted: c.granted,
    version: c.version,
    grantedAt: c.grantedAt?.toISOString() ?? null,
    revokedAt: c.revokedAt?.toISOString() ?? null,
    updatedAt: c.updatedAt.toISOString(),
  };
}

async function assertMemberOwned(userId: string, role: string, memberId: string) {
  const member = await prisma.familyMember.findUnique({ where: { id: memberId } });
  if (!member) throw notFound('Family member not found');
  if (member.ownerUserId !== userId && role !== 'PLATFORM_ADMIN') {
    throw forbidden('You are not authorised to manage this family member.');
  }
  return member;
}

// ---------------------------------------------------------------------------
// Family overview & members
// ---------------------------------------------------------------------------

familyRouter.get(
  '/',
  requireAuth,
  requirePermission('MANAGE_FAMILY'),
  asHandler(async (req, res) => {
    const members = await prisma.familyMember.findMany({
      where: { ownerUserId: req.user!.id, isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    const consents = await prisma.consent.findMany({ where: { userId: req.user!.id } });

    const overview = await Promise.all(
      members.map(async (member) => {
        const reminders = await prisma.medicineReminder.findMany({
          where: { userId: req.user!.id, familyMemberId: member.id, isActive: true },
          orderBy: { createdAt: 'desc' },
        });
        const recentEvents = await prisma.healthTimelineEvent.findMany({
          where: { userId: req.user!.id, familyMemberId: member.id },
          orderBy: { occurredAt: 'desc' },
          take: 5,
        });
        return {
          member: serializeMember(member),
          reminders: reminders.map(serializeReminder),
          recentEvents: recentEvents.map(serializeTimeline),
        };
      }),
    );

    ok(res, {
      members: overview,
      consents: consents.map(serializeConsent),
      notice:
        'Only family members you add (with their consent) appear here. Records are informational and do not replace professional medical advice.',
    });
  }),
);

familyRouter.post(
  '/members',
  requireAuth,
  requirePermission('MANAGE_FAMILY'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(createFamilyMemberSchema, req.body);
    const member = await prisma.familyMember.create({
      data: {
        ownerUserId: req.user!.id,
        fullName: input.fullName,
        relation: input.relation,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        gender: input.gender ?? null,
        bloodGroup: input.bloodGroup ?? null,
        allergiesJson: input.allergies ? JSON.stringify(input.allergies) : null,
        conditionsJson: input.conditions ? JSON.stringify(input.conditions) : null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        avatarUrl: input.avatarUrl ?? null,
        consentedAt: new Date(),
      },
    });
    await audit({ action: 'family.member.create', entity: 'FamilyMember', entityId: member.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeMember(member));
  }),
);

familyRouter.put(
  '/members/:id',
  requireAuth,
  requirePermission('MANAGE_FAMILY'),
  asHandler(async (req, res) => {
    const memberId = routeParam(req, 'id');
    await assertMemberOwned(req.user!.id, req.user!.role, memberId);
    const input = parseOrThrow(createFamilyMemberSchema, req.body);
    const member = await prisma.familyMember.update({
      where: { id: memberId },
      data: {
        fullName: input.fullName,
        relation: input.relation,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        gender: input.gender ?? null,
        bloodGroup: input.bloodGroup ?? null,
        allergiesJson: input.allergies ? JSON.stringify(input.allergies) : null,
        conditionsJson: input.conditions ? JSON.stringify(input.conditions) : null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        avatarUrl: input.avatarUrl ?? null,
      },
    });
    await audit({ action: 'family.member.update', entity: 'FamilyMember', entityId: memberId, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, serializeMember(member));
  }),
);

familyRouter.delete(
  '/members/:id',
  requireAuth,
  requirePermission('MANAGE_FAMILY'),
  asHandler(async (req, res) => {
    const memberId = routeParam(req, 'id');
    await assertMemberOwned(req.user!.id, req.user!.role, memberId);
    await prisma.familyMember.update({ where: { id: memberId }, data: { isActive: false } });
    await audit({ action: 'family.member.remove', entity: 'FamilyMember', entityId: memberId, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, { ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Medicine reminders
// ---------------------------------------------------------------------------

familyRouter.get(
  '/reminders',
  requireAuth,
  requirePermission('MANAGE_REMINDERS'),
  asHandler(async (req, res) => {
    const reminders = await prisma.medicineReminder.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });
    ok(res, reminders.map(serializeReminder));
  }),
);

familyRouter.post(
  '/reminders',
  requireAuth,
  requirePermission('MANAGE_REMINDERS'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(upsertReminderSchema, req.body);
    if (input.familyMemberId) await assertMemberOwned(req.user!.id, req.user!.role, input.familyMemberId);
    const reminder = await prisma.medicineReminder.create({
      data: {
        userId: req.user!.id,
        familyMemberId: input.familyMemberId ?? null,
        medicineName: input.medicineName,
        dosage: input.dosage ?? null,
        instructions: input.instructions ?? null,
        frequency: input.frequency ?? 'DAILY',
        timesJson: input.times ? JSON.stringify(input.times) : null,
        daysOfWeekJson: input.daysOfWeek ? JSON.stringify(input.daysOfWeek) : null,
        startDate: new Date(input.startDate),
        endDate: input.endDate ? new Date(input.endDate) : null,
        isActive: input.isActive ?? true,
      },
    });
    await audit({ action: 'reminder.create', entity: 'MedicineReminder', entityId: reminder.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeReminder(reminder));
  }),
);

familyRouter.put(
  '/reminders/:id',
  requireAuth,
  requirePermission('MANAGE_REMINDERS'),
  asHandler(async (req, res) => {
    const reminderId = routeParam(req, 'id');
    const existing = await prisma.medicineReminder.findUnique({ where: { id: reminderId } });
    if (!existing) throw notFound('Reminder not found');
    if (existing.userId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You are not authorised to edit this reminder.');
    }
    const input = parseOrThrow(upsertReminderSchema, req.body);
    if (input.familyMemberId) await assertMemberOwned(req.user!.id, req.user!.role, input.familyMemberId);
    const reminder = await prisma.medicineReminder.update({
      where: { id: reminderId },
      data: {
        familyMemberId: input.familyMemberId ?? null,
        medicineName: input.medicineName,
        dosage: input.dosage ?? null,
        instructions: input.instructions ?? null,
        frequency: input.frequency ?? 'DAILY',
        timesJson: input.times ? JSON.stringify(input.times) : null,
        daysOfWeekJson: input.daysOfWeek ? JSON.stringify(input.daysOfWeek) : null,
        startDate: new Date(input.startDate),
        endDate: input.endDate ? new Date(input.endDate) : null,
        isActive: input.isActive ?? existing.isActive,
      },
    });
    await audit({ action: 'reminder.update', entity: 'MedicineReminder', entityId: reminderId, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, serializeReminder(reminder));
  }),
);

familyRouter.delete(
  '/reminders/:id',
  requireAuth,
  requirePermission('MANAGE_REMINDERS'),
  asHandler(async (req, res) => {
    const reminderId = routeParam(req, 'id');
    const existing = await prisma.medicineReminder.findUnique({ where: { id: reminderId } });
    if (!existing) throw notFound('Reminder not found');
    if (existing.userId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You are not authorised to delete this reminder.');
    }
    await prisma.medicineReminder.delete({ where: { id: reminderId } });
    await audit({ action: 'reminder.delete', entity: 'MedicineReminder', entityId: reminderId, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, { ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Health timeline
// ---------------------------------------------------------------------------

familyRouter.get(
  '/timeline',
  requireAuth,
  asHandler(async (req, res) => {
    const q = parseOrThrow(timelineQuerySchema, req.query);
    const where: Record<string, unknown> = { userId: req.user!.id };
    if (q.familyMemberId) where.familyMemberId = q.familyMemberId;
    if (q.kind) where.kind = q.kind;
    if (q.from || q.to) {
      where.occurredAt = {
        ...(q.from ? { gte: new Date(q.from) } : {}),
        ...(q.to ? { lte: new Date(q.to) } : {}),
      };
    }
    const events = await prisma.healthTimelineEvent.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    });
    const total = await prisma.healthTimelineEvent.count({ where });
    ok(res, events.map(serializeTimeline), paginationMeta(q.page, q.pageSize, total));
  }),
);

familyRouter.post(
  '/timeline',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(logTimelineEventSchema, req.body);
    if (input.familyMemberId) await assertMemberOwned(req.user!.id, req.user!.role, input.familyMemberId);
    const event = await prisma.healthTimelineEvent.create({
      data: {
        userId: req.user!.id,
        familyMemberId: input.familyMemberId ?? null,
        kind: input.kind,
        title: input.title,
        summary: input.summary ?? null,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        sourceType: 'USER',
        dataJson: input.data ? JSON.stringify(input.data) : null,
      },
    });
    await audit({ action: 'timeline.log', entity: 'HealthTimelineEvent', entityId: event.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    created(res, serializeTimeline(event));
  }),
);

// ---------------------------------------------------------------------------
// Consent
// ---------------------------------------------------------------------------

familyRouter.get(
  '/consents',
  requireAuth,
  asHandler(async (req, res) => {
    const consents = await prisma.consent.findMany({ where: { userId: req.user!.id }, orderBy: { scope: 'asc' } });
    ok(res, consents.map(serializeConsent));
  }),
);

familyRouter.put(
  '/consents',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(consentUpdateSchema, req.body);
    const existing = await prisma.consent.findFirst({ where: { userId: req.user!.id, scope: input.scope } });
    const data = {
      granted: input.granted,
      version: input.version ?? existing?.version ?? null,
      grantedAt: input.granted ? new Date() : existing?.grantedAt ?? null,
      revokedAt: input.granted ? null : new Date(),
    };
    const consent = existing
      ? await prisma.consent.update({ where: { id: existing.id }, data })
      : await prisma.consent.create({ data: { userId: req.user!.id, scope: input.scope, ...data } });
    await audit({ action: 'consent.update', entity: 'Consent', entityId: consent.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { scope: input.scope, granted: input.granted }, req });
    ok(res, serializeConsent(consent));
  }),
);

// ---------------------------------------------------------------------------
// Emergency Health ID
// ---------------------------------------------------------------------------

healthIdRouter.get(
  '/me',
  requireAuth,
  requirePermission('MANAGE_OWN_HEALTH_ID'),
  asHandler(async (req, res) => {
    const record = await prisma.emergencyHealthId.findUnique({ where: { userId: req.user!.id } });
    if (!record) {
      ok(res, null, { notice: 'You have not created an Emergency Health ID yet.' });
      return;
    }
    const profile = await prisma.userProfile.findUnique({ where: { userId: req.user!.id } });
    ok(res, {
      healthId: serializeHealthId(record),
      displayName: profile?.fullName ?? null,
      notice:
        'Your Emergency Health ID can be shown or scanned in an emergency. Anyone with the link/PIN can read the medical summary you choose to include — keep the PIN private.',
    });
  }),
);

healthIdRouter.put(
  '/me',
  requireAuth,
  requirePermission('MANAGE_OWN_HEALTH_ID'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(emergencyHealthIdSchema, req.body);
    const existing = await prisma.emergencyHealthId.findUnique({ where: { userId: req.user!.id } });
    const publicToken = existing?.publicToken ?? randomBytes(16).toString('hex');

    const data = {
      bloodGroup: input.bloodGroup ?? null,
      allergiesJson: input.allergies ? JSON.stringify(input.allergies) : null,
      conditionsJson: input.conditions ? JSON.stringify(input.conditions) : null,
      medicationsJson: input.medications ? JSON.stringify(input.medications) : null,
      organDonor: input.organDonor ?? false,
      contactsJson: input.contacts
        ? JSON.stringify(
            input.contacts.map((c) => ({ name: c.name, phone: c.phone, relationship: c.relationship ?? null })),
          )
        : null,
      isActive: input.isActive ?? existing?.isActive ?? false,
      accessPin: input.accessPin ? sha256(input.accessPin) : existing?.accessPin ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    };

    const record = existing
      ? await prisma.emergencyHealthId.update({ where: { id: existing.id }, data })
      : await prisma.emergencyHealthId.create({ data: { userId: req.user!.id, publicToken, ...data } });

    await audit({ action: 'healthId.upsert', entity: 'EmergencyHealthId', entityId: record.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, serializeHealthId(record), {
      notice: 'Emergency Health ID saved. Share the QR or link with your emergency contacts.',
    });
  }),
);

/** Public resolution by token — no auth. Inactive/expired/PIN-protected IDs never leak data. */
healthIdRouter.get(
  '/resolve/:token',
  asHandler(async (req, res) => {
    const token = routeParam(req, 'token');
    const pin = typeof req.query.pin === 'string' ? req.query.pin : undefined;
    const record = await prisma.emergencyHealthId.findUnique({ where: { publicToken: token } });
    if (!record || !record.isActive) {
      ok(
        res,
        { record: null, found: false, reason: record ? 'INACTIVE' : 'NOT_FOUND' },
        { notice: 'No active Emergency Health ID matches this link.' },
      );
      return;
    }
    if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
      ok(res, { record: null, found: false, reason: 'EXPIRED' }, { notice: 'This Emergency Health ID has expired.' });
      return;
    }
    if (record.accessPin) {
      if (!pin) {
        ok(
          res,
          { record: null, found: false, reason: 'PIN_REQUIRED' },
          { notice: 'This Emergency Health ID is protected. Enter the PIN to view it.' },
        );
        return;
      }
      if (sha256(pin) !== record.accessPin) {
        ok(res, { record: null, found: false, reason: 'PIN_INCORRECT' }, { notice: 'The PIN you entered is incorrect.' });
        return;
      }
    }

    await prisma.emergencyHealthId.update({ where: { id: record.id }, data: { lastAccessedAt: new Date() } });

    const profile = await prisma.userProfile.findUnique({ where: { userId: record.userId } });
    const payload: PublicEmergencyHealthId = {
      publicToken: record.publicToken,
      bloodGroup: (record.bloodGroup as BloodGroup | null) ?? null,
      allergies: parseJsonArray(record.allergiesJson),
      conditions: parseJsonArray(record.conditionsJson),
      medications: parseJsonArray(record.medicationsJson),
      organDonor: record.organDonor,
      contacts: parseJson<PublicEmergencyHealthId['contacts']>(record.contactsJson) ?? [],
      displayName: profile?.fullName ?? null,
      updatedAt: record.updatedAt.toISOString(),
      notice:
        'This is a self-declared emergency medical summary. It is not a clinical record — verify with the patient or a clinician.',
    };
    ok(res, { record: payload, found: true });
  }),
);
