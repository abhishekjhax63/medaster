import { Router } from 'express';
import type { Doctor as DoctorRecord } from '@prisma/client';
import type {
  Appointment,
  DoctorQualification,
  DoctorSearchResultItem,
  RecordDataSource,
  RecordVerificationStatus,
} from '@medaster/shared-types';
import {
  createAppointmentSchema,
  doctorSearchQuerySchema,
  updateAppointmentStatusSchema,
  upsertDoctorAvailabilitySchema,
  upsertDoctorSchema,
} from '@medaster/validation';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, paginationMeta, parseOrThrow, routeParam } from '../lib/http.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { eventHub } from '../lib/events.js';
import { boundingBox, distanceMeters } from '../lib/geo.js';
import { buildProvenance, parseJson, parseJsonArray } from '../lib/provenance.js';
import { locationProvider } from '../providers/location.js';
import { env, isDemoMode } from '../env.js';

export const doctorsRouter = Router();
export const appointmentsRouter = Router();

const DIRECTORY_CATEGORIES = ['healthcare.doctors', 'healthcare.clinic_or_praxis'];
const DIRECTORY_NOTICE =
  'Doctor results include an OpenStreetMap directory listing. Directory entries are unfiltered, unverified public map data — always confirm registration, timings and fees directly with the clinic.';

function serializeDoctor(doctor: DoctorRecord): DoctorSearchResultItem {
  const qualifications = parseJson<DoctorQualification[]>(doctor.qualificationsJson) ?? [];
  return {
    id: doctor.id,
    userId: doctor.userId,
    fullName: doctor.fullName,
    registrationNumber: doctor.registrationNumber,
    registrationCouncil: doctor.registrationCouncil,
    registrationVerified: doctor.registrationVerified,
    registrationSource: doctor.registrationSource,
    qualifications,
    specialities: parseJsonArray(doctor.specialitiesJson),
    yearsExperience: doctor.yearsExperience,
    languages: parseJsonArray(doctor.languagesJson),
    bio: doctor.bio,
    hospitalId: doctor.hospitalId,
    clinicName: doctor.clinicName,
    addressLine: doctor.addressLine,
    city: doctor.city,
    state: doctor.state,
    postcode: doctor.postcode,
    location:
      doctor.latitude !== null && doctor.longitude !== null
        ? { lat: doctor.latitude, lng: doctor.longitude }
        : null,
    phone: doctor.phone,
    consultationFee: doctor.consultationFee,
    currency: doctor.currency,
    isAcceptingAppointments: doctor.isAcceptingAppointments,
    isActive: doctor.isActive,
    verificationStatus: doctor.verificationStatus as RecordVerificationStatus,
    provenance: buildProvenance({
      source: doctor.dataSource,
      sourceUrl: doctor.dataSourceUrl,
      verificationStatus: doctor.verificationStatus,
      lastUpdatedAt: doctor.lastSyncedAt ?? doctor.updatedAt,
      isDemo: doctor.isDemo,
    }),
    distanceMeters: null,
    dataSource: doctor.dataSource as RecordDataSource,
  };
}

function serializeAppointment(
  appointment: {
    id: string;
    userId: string;
    doctorId: string;
    scheduledAt: Date;
    durationMinutes: number;
    mode: string;
    status: string;
    reason: string | null;
    confirmationSource: string | null;
    confirmationCode: string | null;
    confirmedAt: Date | null;
    cancelledAt: Date | null;
    cancellationReason: string | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  doctorName: string,
): Appointment {
  return {
    id: appointment.id,
    userId: appointment.userId,
    doctorId: appointment.doctorId,
    doctorName,
    scheduledAt: appointment.scheduledAt.toISOString(),
    durationMinutes: appointment.durationMinutes,
    mode: appointment.mode as Appointment['mode'],
    status: appointment.status as Appointment['status'],
    reason: appointment.reason,
    confirmationSource: appointment.confirmationSource,
    confirmationCode: appointment.confirmationCode,
    confirmedAt: appointment.confirmedAt?.toISOString() ?? null,
    cancelledAt: appointment.cancelledAt?.toISOString() ?? null,
    cancellationReason: appointment.cancellationReason,
    notes: appointment.notes,
    createdAt: appointment.createdAt.toISOString(),
    updatedAt: appointment.updatedAt.toISOString(),
  };
}

async function resolveOrigin(location?: { lat: number; lng: number }, city?: string) {
  if (location) return location;
  if (!city) return null;
  const suggestions = await locationProvider.autocomplete(city, undefined, 1).catch(() => []);
  return suggestions[0] ? { lat: suggestions[0].lat, lng: suggestions[0].lng } : null;
}

// ---------------------------------------------------------------------------
// Doctor directory
// ---------------------------------------------------------------------------

doctorsRouter.get(
  '/search',
  asHandler(async (req, res) => {
    const q = parseOrThrow(doctorSearchQuerySchema, req.query);
    const origin = await resolveOrigin(
      q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined,
      q.city,
    );

    const where: Record<string, unknown> = {
      isActive: true,
      ...(!isDemoMode ? { verificationStatus: { in: ['VERIFIED', 'PARTNER_CONFIRMED'] } } : {}),
    };
    if (q.city) where.city = { contains: q.city };
    if (q.requireAccepting) where.isAcceptingAppointments = true;
    if (origin) {
      const bb = boundingBox(origin, q.radiusKm);
      where.latitude = { gte: bb.minLat, lte: bb.maxLat };
      where.longitude = { gte: bb.minLng, lte: bb.maxLng };
    }
    if (q.query) {
      where.OR = [
        { fullName: { contains: q.query } },
        { clinicName: { contains: q.query } },
        { specialitiesJson: { contains: q.query } },
      ];
    }
    if (q.speciality) where.specialitiesJson = { contains: q.speciality };

    const doctors = await prisma.doctor.findMany({ where, take: 200 });
    const platformItems = doctors
      .map((d) => {
        const item = serializeDoctor(d);
        item.distanceMeters =
          origin && item.location ? distanceMeters(origin, item.location) : null;
        return item;
      })
      .filter((item) => !origin || (item.distanceMeters ?? Infinity) <= q.radiusKm * 1000);

    // Directory portion — clearly labelled, never mixed-in as verified.
    let directoryItems: DoctorSearchResultItem[] = [];
    if (origin && !q.requireAccepting) {
      const places = await locationProvider
        .placesNearby(origin, DIRECTORY_CATEGORIES, q.radiusKm * 1000, 30)
        .catch(() => []);
      directoryItems = places
        .filter((p) => !q.query || p.name.toLowerCase().includes(q.query.toLowerCase()))
        .map<DoctorSearchResultItem>((p) => ({
          id: `osm:${p.id}`,
          userId: null,
          fullName: p.name,
          registrationNumber: null,
          registrationCouncil: null,
          registrationVerified: false,
          registrationSource: null,
          qualifications: [],
          specialities: [],
          yearsExperience: null,
          languages: [],
          bio: null,
          hospitalId: null,
          clinicName: p.name,
          addressLine: p.address.line1 ?? null,
          city: p.address.city ?? null,
          state: p.address.state ?? null,
          postcode: p.address.postcode ?? null,
          location: p.location,
          phone: p.phone ?? null,
          consultationFee: null,
          currency: 'INR',
          isAcceptingAppointments: false,
          isActive: true,
          verificationStatus: 'UNVERIFIED',
          provenance: buildProvenance({
            source: 'OSM',
            sourceUrl: 'https://www.openstreetmap.org',
            verificationStatus: 'UNVERIFIED',
            lastUpdatedAt: null,
            isDemo: false,
          }),
          distanceMeters: distanceMeters(origin, p.location),
          dataSource: 'OSM',
        }));
    }

    const all = [...platformItems, ...directoryItems].sort(
      (a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity),
    );
    const start = (q.page - 1) * q.pageSize;
    const items = all.slice(start, start + q.pageSize);

    ok(
      res,
      { items, radiusKm: q.radiusKm, provider: locationProvider.name, notice: DIRECTORY_NOTICE },
      { ...paginationMeta(q.page, q.pageSize, all.length), demoMode: isDemoMode },
    );
  }),
);

// ---------------------------------------------------------------------------
// Own doctor profile (for DOCTOR role)
// ---------------------------------------------------------------------------

doctorsRouter.get(
  '/me',
  requireAuth,
  asHandler(async (req, res) => {
    const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id } });
    if (!doctor) throw notFound('No doctor profile is linked to your account yet.');
    ok(res, serializeDoctor(doctor));
  }),
);

doctorsRouter.put(
  '/me',
  requireAuth,
  requirePermission('MANAGE_DOCTOR_PROFILE'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(upsertDoctorSchema, req.body);
    const existing = await prisma.doctor.findUnique({ where: { userId: req.user!.id } });

    const data = {
      fullName: input.fullName,
      registrationNumber: input.registrationNumber ?? null,
      registrationCouncil: input.registrationCouncil ?? null,
      registrationSource: input.registrationSource ?? null,
      registrationSourceUrl: input.registrationSourceUrl ?? null,
      qualificationsJson: input.qualifications ? JSON.stringify(input.qualifications) : null,
      specialitiesJson: input.specialities ? JSON.stringify(input.specialities) : null,
      yearsExperience: input.yearsExperience ?? null,
      languagesJson: input.languages ? JSON.stringify(input.languages) : null,
      bio: input.bio ?? null,
      clinicName: input.clinicName ?? null,
      addressLine: input.addressLine ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      postcode: input.postcode ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      phone: input.phone ?? null,
      consultationFee: input.consultationFee ?? null,
      isAcceptingAppointments: input.isAcceptingAppointments ?? false,
      // A registration is only marked verified when a real source is supplied.
      registrationVerified: Boolean(input.registrationSourceUrl),
      verificationStatus: input.registrationSourceUrl ? 'PARTIALLY_VERIFIED' : 'UNVERIFIED',
      dataSource: 'PLATFORM',
      lastSyncedAt: new Date(),
    };

    const doctor = existing
      ? await prisma.doctor.update({ where: { id: existing.id }, data })
      : await prisma.doctor.create({ data: { ...data, userId: req.user!.id } });

    await audit({
      action: existing ? 'doctor.profile.update' : 'doctor.profile.create',
      entity: 'Doctor',
      entityId: doctor.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      req,
    });
    ok(res, serializeDoctor(doctor));
  }),
);

doctorsRouter.put(
  '/:id/availability',
  requireAuth,
  asHandler(async (req, res) => {
    const doctorId = routeParam(req, 'id');
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) throw notFound('Doctor not found');
    if (doctor.userId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You can only manage your own availability.');
    }
    if (requestIsEmpty(req.body)) throw badRequest('No availability slots were provided.');
    const input = parseOrThrow(upsertDoctorAvailabilitySchema, req.body);

    const result = await prisma.$transaction(async (tx) => {
      await tx.doctorAvailability.deleteMany({ where: { doctorId } });
      for (const slot of input.slots) {
        await tx.doctorAvailability.create({
          data: {
            doctorId,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            slotMinutes: slot.slotMinutes ?? 15,
            mode: slot.mode ?? 'IN_PERSON',
            capacity: slot.capacity ?? null,
            source: slot.source ?? 'DOCTOR_PROVIDED',
            lastConfirmedAt: new Date(),
          },
        });
      }
      return tx.doctorAvailability.findMany({ where: { doctorId }, orderBy: { dayOfWeek: 'asc' } });
    });

    await audit({
      action: 'doctor.availability.update',
      entity: 'DoctorAvailability',
      entityId: doctorId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { slots: input.slots.length },
      req,
    });
    ok(
      res,
      result.map((slot) => ({
        id: slot.id,
        doctorId: slot.doctorId,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        slotMinutes: slot.slotMinutes,
        mode: slot.mode,
        capacity: slot.capacity,
        source: slot.source,
        lastConfirmedAt: slot.lastConfirmedAt?.toISOString() ?? null,
      })),
    );
  }),
);

doctorsRouter.get(
  '/:id',
  asHandler(async (req, res) => {
    const doctorId = routeParam(req, 'id');
    const doctor = await prisma.doctor.findFirst({ where: { id: doctorId, isActive: true } });
    if (!doctor) throw notFound('Doctor not found');
    const availability = await prisma.doctorAvailability.findMany({
      where: { doctorId },
      orderBy: { dayOfWeek: 'asc' },
    });
    ok(res, {
      doctor: serializeDoctor(doctor),
      availability: availability.map((slot) => ({
        id: slot.id,
        doctorId: slot.doctorId,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        slotMinutes: slot.slotMinutes,
        mode: slot.mode,
        capacity: slot.capacity,
        source: slot.source,
        lastConfirmedAt: slot.lastConfirmedAt?.toISOString() ?? null,
      })),
      notice:
        'Availability is provided by the doctor or their clinic. Confirm the exact appointment slot before visiting.',
    });
  }),
);

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

appointmentsRouter.post(
  '/',
  requireAuth,
  requirePermission('BOOK_APPOINTMENT'),
  asHandler(async (req, res) => {
    const input = parseOrThrow(createAppointmentSchema, req.body);
    const doctor = await prisma.doctor.findFirst({ where: { id: input.doctorId, isActive: true } });
    if (!doctor) throw notFound('Doctor not found');

    const appointment = await prisma.appointment.create({
      data: {
        userId: req.user!.id,
        doctorId: doctor.id,
        scheduledAt: new Date(input.scheduledAt),
        mode: input.mode ?? 'IN_PERSON',
        reason: input.reason ?? null,
        status: 'REQUESTED',
      },
    });

    await audit({
      action: 'appointment.request',
      entity: 'Appointment',
      entityId: appointment.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { doctorId: doctor.id },
      req,
    });
    eventHub.publish('notification.created', { kind: 'appointment.requested', appointmentId: appointment.id });
    created(res, {
      appointment: serializeAppointment(appointment, doctor.fullName),
      confirmedByProvider: false,
      notice:
        'Your appointment request has been recorded and shared with the clinic. It is not confirmed until the provider accepts it.',
    });
  }),
);

appointmentsRouter.get(
  '/',
  requireAuth,
  asHandler(async (req, res) => {
    const mine = await prisma.appointment.findMany({
      where: { userId: req.user!.id },
      orderBy: { scheduledAt: 'desc' },
      take: 100,
    });
    const doctorIds = [...new Set(mine.map((a) => a.doctorId))];
    const doctors = await prisma.doctor.findMany({ where: { id: { in: doctorIds } } });
    const nameById = new Map(doctors.map((d) => [d.id, d.fullName]));
    ok(res, mine.map((a) => serializeAppointment(a, nameById.get(a.doctorId) ?? 'Doctor')));
  }),
);

/** Doctors see the requests addressed to their own profile. */
appointmentsRouter.get(
  '/incoming',
  requireAuth,
  asHandler(async (req, res) => {
    const doctor = await prisma.doctor.findUnique({ where: { userId: req.user!.id } });
    if (!doctor) throw notFound('No doctor profile is linked to your account.');
    const appointments = await prisma.appointment.findMany({
      where: { doctorId: doctor.id },
      orderBy: { scheduledAt: 'asc' },
      take: 200,
    });
    ok(res, appointments.map((a) => serializeAppointment(a, doctor.fullName)));
  }),
);

appointmentsRouter.patch(
  '/:id/status',
  requireAuth,
  asHandler(async (req, res) => {
    const appointmentId = routeParam(req, 'id');
    const input = parseOrThrow(updateAppointmentStatusSchema, req.body);
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw notFound('Appointment not found');

    const doctor = await prisma.doctor.findUnique({ where: { id: appointment.doctorId } });
    const isOwner = appointment.userId === req.user!.id;
    const isDoctor = doctor?.userId === req.user!.id;
    if (!isOwner && !isDoctor && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('You are not authorised to change this appointment.');
    }

    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: input.status,
        cancellationReason: input.status === 'CANCELLED' ? input.reason ?? null : appointment.cancellationReason,
        cancelledAt: input.status === 'CANCELLED' ? new Date() : appointment.cancelledAt,
      },
    });
    await audit({
      action: 'appointment.status',
      entity: 'Appointment',
      entityId: appointmentId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { status: input.status },
      req,
    });
    ok(res, serializeAppointment(updated, doctor?.fullName ?? 'Doctor'));
  }),
);

/** Confirmation is only possible when a real schedule source accepts it. */
appointmentsRouter.post(
  '/:id/confirm',
  requireAuth,
  asHandler(async (req, res) => {
    const appointmentId = routeParam(req, 'id');
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw notFound('Appointment not found');
    const doctor = await prisma.doctor.findUnique({ where: { id: appointment.doctorId } });
    if (doctor?.userId !== req.user!.id && req.user!.role !== 'PLATFORM_ADMIN') {
      throw forbidden('Only the treating doctor can confirm this appointment.');
    }

    if (env.appointmentConfirmationSource === 'none') {
      // No real schedule integration — the booking stays a request, honestly.
      ok(
        res,
        {
          appointment: serializeAppointment(appointment, doctor?.fullName ?? 'Doctor'),
          confirmedByProvider: false,
          notice:
            'No live scheduling integration is connected, so appointments cannot be auto-confirmed. The patient is notified that the request is under review.',
        },
      );
      return;
    }

    const confirmed = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'CONFIRMED',
        confirmationSource: env.appointmentConfirmationSource,
        confirmedAt: new Date(),
      },
    });
    await audit({
      action: 'appointment.confirm',
      entity: 'Appointment',
      entityId: appointmentId,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { source: env.appointmentConfirmationSource },
      req,
    });
    ok(res, {
      appointment: serializeAppointment(confirmed, doctor?.fullName ?? 'Doctor'),
      confirmedByProvider: true,
      notice: 'Appointment confirmed.',
    });
  }),
);

function requestIsEmpty(body: unknown): boolean {
  return !body || typeof body !== 'object' || Object.keys(body as object).length === 0;
}
