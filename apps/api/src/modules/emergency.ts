import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { EmergencyEvent, EmergencyProfile } from '@medaster/shared-types';
import { MAX_EMERGENCY_CONTACTS } from '@medaster/shared-types';
import { saveEmergencyProfileSchema, triggerEmergencySchema } from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, mapLink, ok, parseOrThrow, routeParam } from '../lib/http.js';
import { conflict, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { emergencyLimiter } from '../middleware/rateLimit.js';
import { audit } from '../lib/audit.js';
import { isDemoAccount } from '../lib/auth.js';
import { eventHub } from '../lib/events.js';
import { buildEmergencyMessage } from '../providers/sms.js';
import { canDeliverRealSms, dispatchEmergencyNotifications } from '../services/emergencyDispatch.js';
import { env, isDemoMode } from '../env.js';
import { locationProvider } from '../providers/location.js';

export const emergencyRouter = Router();

type ProfileWithContacts = Prisma.EmergencyProfileGetPayload<{ include: { contacts: true } }> | null;

export function serializeEmergencyProfile(profile: ProfileWithContacts): EmergencyProfile | null {
  if (!profile) return null;
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.fullName,
    mobileNumber: profile.mobileNumber,
    alertLanguage: profile.alertLanguage as EmergencyProfile['alertLanguage'],
    alertMessage: profile.alertMessage,
    sirenId: profile.sirenId,
    sensitivity: profile.sensitivity as EmergencyProfile['sensitivity'],
    locationPermissionGranted: profile.locationPermissionGranted,
    testModeEnabled: profile.testModeEnabled,
    featureEnabled: profile.featureEnabled,
    setupCompletedAt: profile.setupCompletedAt ? profile.setupCompletedAt.toISOString() : null,
    contacts: (profile.contacts ?? []).map((c) => ({
      id: c.id,
      emergencyProfileId: c.emergencyProfileId,
      name: c.name,
      phone: c.phone,
      relationship: c.relationship,
      isVerified: c.isVerified,
      priority: c.priority,
      createdAt: c.createdAt.toISOString(),
    })),
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

type EventWithNotifications = Prisma.EmergencyEventGetPayload<{ include: { notifications: true } }>;

export function serializeEmergencyEvent(event: NonNullable<EventWithNotifications>): EmergencyEvent {
  return {
    id: event.id,
    userId: event.userId,
    triggerType: event.triggerType as EmergencyEvent['triggerType'],
    status: event.status as EmergencyEvent['status'],
    isTest: event.isTest,
    detectedAt: event.detectedAt.toISOString(),
    cancelledAt: event.cancelledAt ? event.cancelledAt.toISOString() : null,
    resolvedAt: event.resolvedAt ? event.resolvedAt.toISOString() : null,
    location:
      event.latitude !== null && event.longitude !== null
        ? { lat: event.latitude, lng: event.longitude }
        : null,
    locationAccuracyMeters: event.locationAccuracyMeters,
    resolvedAddress: event.resolvedAddress,
    mapLink: event.mapLink,
    alertMessage: event.alertMessage,
    notifications: (event.notifications ?? []).map((n) => ({
      id: n.id,
      emergencyEventId: n.emergencyEventId,
      contactId: n.emergencyContactId,
      channel: n.channel as EmergencyEvent['notifications'][number]['channel'],
      recipient: n.recipient,
      status: n.status as EmergencyEvent['notifications'][number]['status'],
      providerMessageId: n.providerMessageId,
      retryCount: n.retryCount,
      error: n.error,
      sentAt: n.sentAt ? n.sentAt.toISOString() : null,
      deliveredAt: n.deliveredAt ? n.deliveredAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

emergencyRouter.get(
  '/profile',
  requireAuth,
  asHandler(async (req, res) => {
    const profile = await prisma.emergencyProfile.findUnique({
      where: { userId: req.user!.id },
      include: { contacts: { where: { deletedAt: null }, orderBy: { priority: 'asc' } } },
    });
    ok(res, serializeEmergencyProfile(profile), { maxContacts: MAX_EMERGENCY_CONTACTS });
  }),
);

emergencyRouter.put(
  '/profile',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(saveEmergencyProfileSchema, req.body);
    const userId = req.user!.id;

    if (input.contacts.length > MAX_EMERGENCY_CONTACTS) {
      throw conflict(`A maximum of ${MAX_EMERGENCY_CONTACTS} emergency contacts is allowed.`);
    }

    const setupComplete =
      input.contacts.length >= 1 &&
      input.locationPermissionGranted === true &&
      input.alertMessage.trim().length > 0 &&
      input.mobileNumber.trim().length > 0;

    const profile = await prisma.$transaction(async (tx) => {
      const existing = await tx.emergencyProfile.findUnique({ where: { userId } });
      const base = {
        fullName: input.fullName,
        mobileNumber: input.mobileNumber,
        alertLanguage: input.alertLanguage,
        alertMessage: input.alertMessage,
        sirenId: input.sirenId,
        sensitivity: input.sensitivity,
        locationPermissionGranted: input.locationPermissionGranted,
        testModeEnabled: input.testModeEnabled ?? false,
        featureEnabled: setupComplete,
        setupCompletedAt: setupComplete ? new Date() : null,
      };

      const saved = existing
        ? await tx.emergencyProfile.update({ where: { userId }, data: base })
        : await tx.emergencyProfile.create({ data: { userId, ...base } });

      // Soft-delete removed contacts, then upsert the submitted set.
      const keepIds = input.contacts.map((c) => c.id).filter(Boolean) as string[];
      await tx.emergencyContact.updateMany({
        where: { emergencyProfileId: saved.id, id: { notIn: keepIds.length ? keepIds : ['__none__'] }, deletedAt: null },
        data: { deletedAt: new Date() },
      });

      for (const contact of input.contacts) {
        if (contact.id) {
          await tx.emergencyContact.update({
            where: { id: contact.id },
            data: {
              name: contact.name,
              phone: contact.phone,
              relationship: contact.relationship ?? null,
              priority: contact.priority,
              deletedAt: null,
            },
          });
        } else {
          await tx.emergencyContact.create({
            data: {
              emergencyProfileId: saved.id,
              name: contact.name,
              phone: contact.phone,
              relationship: contact.relationship ?? null,
              priority: contact.priority,
            },
          });
        }
      }

      return tx.emergencyProfile.findUnique({
        where: { id: saved.id },
        include: { contacts: { where: { deletedAt: null }, orderBy: { priority: 'asc' } } },
      });
    });

    await audit({
      action: 'emergency.profile.save',
      entity: 'EmergencyProfile',
      entityId: profile?.id,
      actorUserId: userId,
      actorRole: req.user!.role,
      metadata: { contactCount: input.contacts.length, setupComplete },
      req,
    });

    ok(res, serializeEmergencyProfile(profile), { setupComplete });
  }),
);

emergencyRouter.patch(
  '/profile/enabled',
  requireAuth,
  asHandler(async (req, res) => {
    const { featureEnabled } = parseOrThrow(z.object({ featureEnabled: z.boolean() }), req.body);
    const profile = await prisma.emergencyProfile.findUnique({
      where: { userId: req.user!.id },
      include: { contacts: { where: { deletedAt: null } } },
    });
    if (!profile) throw notFound('Complete your emergency setup before enabling SOS.');

    if (featureEnabled && (!profile.setupCompletedAt || profile.contacts.length === 0)) {
      throw conflict('Emergency setup is incomplete. Add contacts and grant location permission first.');
    }

    const updated = await prisma.emergencyProfile.update({
      where: { id: profile.id },
      data: { featureEnabled },
      include: { contacts: { where: { deletedAt: null }, orderBy: { priority: 'asc' } } },
    });
    await audit({ action: 'emergency.feature.toggle', entity: 'EmergencyProfile', entityId: updated.id, actorUserId: req.user!.id, actorRole: req.user!.role, metadata: { featureEnabled }, req });
    ok(res, serializeEmergencyProfile(updated));
  }),
);

emergencyRouter.post(
  '/trigger',
  requireAuth,
  emergencyLimiter,
  asHandler(async (req, res) => {
    const input = parseOrThrow(triggerEmergencySchema, req.body);
    const userId = req.user!.id;

    const profile = await prisma.emergencyProfile.findUnique({
      where: { userId },
      include: { contacts: { where: { deletedAt: null }, orderBy: { priority: 'asc' } } },
    });
    if (!profile) throw notFound('Complete your emergency setup before using SOS.');
    if (!profile.featureEnabled && input.triggerType !== 'TEST') {
      throw conflict('Emergency SOS is disabled. Enable it in the Emergency dashboard.');
    }

    // Duplicate-alert prevention: ignore a new trigger within 60s of the last
    // active (non-cancelled) event for the same user.
    const recent = await prisma.emergencyEvent.findFirst({
      where: {
        userId,
        isTest: false,
        cancelledAt: null,
        detectedAt: { gte: new Date(Date.now() - 60_000) },
      },
      orderBy: { detectedAt: 'desc' },
    });
    if (recent && input.triggerType !== 'TEST') {
      const existing = await prisma.emergencyEvent.findUnique({
        where: { id: recent.id },
        include: { notifications: true },
      });
      ok(res, {
        event: serializeEmergencyEvent(existing!),
        dispatchStarted: false,
        contactsTargeted: existing!.notifications.length,
        demoMode: isDemoMode,
      }, { duplicateSuppressed: true });
      return;
    }

    const isTest = input.triggerType === 'TEST' || profile.testModeEnabled;

    // Demo/hackathon sessions never send real alerts — every SOS from a demo
    // account is forced into simulated mode so no real SMS is ever attempted.
    const actor = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    const isDemoSos = isTest || isDemoAccount(actor?.email);

    // Resolve a readable address when a location is supplied.
    let resolvedAddress = input.resolvedAddress ?? null;
    if (!resolvedAddress && input.location) {
      try {
        const geo = await locationProvider.reverse(input.location);
        resolvedAddress = geo.formatted || null;
      } catch {
        resolvedAddress = null; // location text is optional — never block the alert
      }
    }

    const link = input.location ? mapLink(input.location.lat, input.location.lng) : null;
    const message = buildEmergencyMessage({
      userName: profile.fullName,
      userPhone: profile.mobileNumber,
      address: resolvedAddress,
      mapLink: link,
      customMessage: profile.alertMessage,
      isTest,
    });

    const event = await prisma.emergencyEvent.create({
      data: {
        userId,
        triggerType: input.triggerType,
        status: isDemoSos ? 'SIMULATED' : 'DISPATCHING',
        isTest: isDemoSos,
        sensorMeta: input.sensorMeta ? JSON.stringify(input.sensorMeta) : null,
        latitude: input.location?.lat ?? null,
        longitude: input.location?.lng ?? null,
        locationAccuracyMeters: input.locationAccuracyMeters ?? null,
        resolvedAddress,
        mapLink: link,
        alertMessage: message,
        dispatchStartedAt: new Date(),
      },
    });

    // Create one notification row per contact (delivery state tracked honestly).
    await prisma.emergencyNotification.createMany({
      data: profile.contacts.map((c) => ({
        emergencyEventId: event.id,
        emergencyContactId: c.id,
        channel: 'SMS',
        recipient: c.phone,
        messageBody: message,
        status: isDemoSos ? 'SIMULATED' : 'PENDING',
        providerName: isDemoSos ? 'simulation' : null,
      })),
    });

    const full = await prisma.emergencyEvent.findUnique({
      where: { id: event.id },
      include: { notifications: true },
    });

    // Real alerts dispatch even in demo mode when a live gateway is configured;
    // only TEST alerts and demo/hackathon accounts stay simulated.
    let dispatchStarted = false;
    if (!isDemoSos) {
      const dispatched = await dispatchEmergencyNotifications(event.id);
      dispatchStarted = dispatched;
    }

    eventHub.publish('emergency.created', { eventId: event.id, userId, isTest: isDemoSos });

    const simulated = isDemoSos || !canDeliverRealSms();
    const deliveryPreview = simulated
      ? profile.contacts.map((c) => ({ recipient: c.phone, message }))
      : undefined;

    created(res, {
      event: serializeEmergencyEvent(full!),
      dispatchStarted,
      contactsTargeted: profile.contacts.length,
      demoMode: simulated,
      deliveryPreview,
    });
  }),
);

emergencyRouter.post(
  '/events/:id/cancel',
  requireAuth,
  asHandler(async (req, res) => {
    const eventId = routeParam(req, 'id');
    const event = await prisma.emergencyEvent.findFirst({
      where: { id: eventId, userId: req.user!.id },
    });
    if (!event) throw notFound('Emergency event not found');
    if (event.cancelledAt) {
      const existing = await prisma.emergencyEvent.findUnique({ where: { id: event.id }, include: { notifications: true } });
      ok(res, serializeEmergencyEvent(existing!));
      return;
    }

    const updated = await prisma.emergencyEvent.update({
      where: { id: event.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
      include: { notifications: true },
    });
    await audit({ action: 'emergency.cancel', entity: 'EmergencyEvent', entityId: event.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    eventHub.publish('emergency.updated', { eventId: event.id, status: 'CANCELLED' });
    ok(res, serializeEmergencyEvent(updated));
  }),
);

emergencyRouter.get(
  '/events',
  requireAuth,
  asHandler(async (req, res) => {
    const events = await prisma.emergencyEvent.findMany({
      where: { userId: req.user!.id },
      include: { notifications: true },
      orderBy: { detectedAt: 'desc' },
      take: 50,
    });
    ok(res, events.map((e) => serializeEmergencyEvent(e)));
  }),
);

emergencyRouter.get(
  '/config',
  asHandler(async (_req, res) => {
    ok(res, {
      maxContacts: MAX_EMERGENCY_CONTACTS,
      sirenOptions: [
        { id: 'default-siren', label: 'Standard emergency siren' },
        { id: 'pulse-siren', label: 'Pulsing siren' },
        { id: 'custom', label: 'Custom (upload your own)' },
      ],
      sensitivityOptions: ['LOW', 'MEDIUM', 'HIGH'],
      smsProvider: env.smsProvider,
      demoMode: isDemoMode,
      contactVerificationRequired: true,
    });
  }),
);
