import { z } from 'zod';
import {
  ALERT_LANGUAGES,
  APPOINTMENT_MODES,
  BED_CATEGORIES,
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  COLLECTION_MODES,
  CONSENT_SCOPES,
  DIAGNOSTIC_BOOKING_STATUSES,
  EMERGENCY_TRIGGER_TYPES,
  FAMILY_RELATIONS,
  GENDERS,
  REMINDER_FREQUENCIES,
  SENSOR_SENSITIVITY_LEVELS,
  TIMELINE_EVENT_KINDS,
} from '@medaster/shared-types';

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const bloodGroupSchema = z.enum(BLOOD_GROUPS);
export const bloodComponentSchema = z.enum(BLOOD_COMPONENTS);
export const bedCategorySchema = z.enum(BED_CATEGORIES);
export const alertLanguageSchema = z.enum(ALERT_LANGUAGES);
export const sensitivitySchema = z.enum(SENSOR_SENSITIVITY_LEVELS);
export const genderSchema = z.enum(GENDERS);

/** E.164-ish phone validation — tolerant of +country code and Indian 10-digit. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code');

export const emailSchema = z.string().trim().email('Enter a valid email address');

/**
 * Query-string boolean that respects "false"/"0" (unlike z.coerce.boolean,
 * which treats any non-empty string as true).
 */
export const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128).optional(),
    role: z.enum(['PATIENT', 'DONOR']).default('PATIENT'),
  })
  .refine((v) => Boolean(v.email) || Boolean(v.phone), {
    message: 'Provide an email or a phone number',
    path: ['email'],
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
  password: z.string().min(1, 'Password is required'),
});

export const otpRequestSchema = z.object({
  identifier: z.string().trim().min(3),
  purpose: z.enum(['LOGIN', 'SIGNUP', 'VERIFY_CONTACT', 'RESET_PASSWORD']),
});

export const otpVerifySchema = otpRequestSchema.extend({
  code: z.string().trim().regex(/^\d{4,8}$/, 'Enter the OTP code'),
});

export const passwordResetRequestSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
});

export const passwordResetConfirmSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
  code: z.string().trim().regex(/^\d{4,8}$/, 'Enter the OTP code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  gender: genderSchema.optional(),
  preferredLanguage: alertLanguageSchema.optional(),
  address: z.string().trim().max(400).optional(),
  location: geoPointSchema.optional(),
  avatarUrl: z.string().url().optional(),
});

// ---------------------------------------------------------------------------
// Emergency
// ---------------------------------------------------------------------------

export const emergencyContactSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, 'Contact name is required').max(120),
  phone: phoneSchema,
  relationship: z.string().trim().max(60).optional(),
  priority: z.number().int().min(1).max(5),
});

export const saveEmergencyProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  mobileNumber: phoneSchema,
  alertLanguage: alertLanguageSchema.default('en'),
  alertMessage: z.string().trim().min(5, 'Alert message is required').max(480),
  sirenId: z.string().trim().min(1, 'Select a siren'),
  sensitivity: sensitivitySchema.default('MEDIUM'),
  locationPermissionGranted: z.literal(true, {
    errorMap: () => ({ message: 'Location permission must be granted to enable SOS' }),
  }),
  testModeEnabled: z.boolean().optional().default(false),
  contacts: z
    .array(emergencyContactSchema)
    .min(1, 'At least one emergency contact is required')
    .max(5, 'A maximum of 5 emergency contacts is allowed'),
});

export const triggerEmergencySchema = z.object({
  triggerType: z.enum(['SHAKE_DETECTED', 'MANUAL_SOS', 'TEST']),
  location: geoPointSchema.optional(),
  locationAccuracyMeters: z.number().min(0).max(100000).optional(),
  resolvedAddress: z.string().max(500).optional(),
  sensorMeta: z.record(z.unknown()).optional(),
});

export { EMERGENCY_TRIGGER_TYPES };

// ---------------------------------------------------------------------------
// Bloodbank
// ---------------------------------------------------------------------------

export const bloodSearchQuerySchema = z.object({
  bloodGroup: bloodGroupSchema,
  component: bloodComponentSchema.optional(),
  location: geoPointSchema.optional(),
  city: z.string().trim().max(120).optional(),
  postcode: z.string().trim().max(12).optional(),
  radiusKm: z.coerce.number().min(1).max(200).default(25),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createBloodRequestSchema = z.object({
  patientName: z.string().trim().min(2, 'Patient name is required').max(120),
  bloodGroup: bloodGroupSchema,
  component: bloodComponentSchema,
  unitsRequired: z.coerce.number().int().min(1, 'At least 1 unit').max(50),
  hospitalId: z.string().optional(),
  hospitalName: z.string().trim().max(200).optional(),
  contactName: z.string().trim().min(2, 'Contact name is required').max(120),
  contactPhone: phoneSchema,
  urgency: z.enum(['NORMAL', 'URGENT', 'CRITICAL']).default('URGENT'),
  location: geoPointSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateBloodRequestStatusSchema = z.object({
  status: z.enum(['PENDING', 'ACCEPTED', 'CONTACTED', 'FULFILLED', 'CANCELLED']),
  note: z.string().trim().max(500).optional(),
});

export const registerDonorSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  phone: phoneSchema,
  bloodGroup: bloodGroupSchema,
  location: geoPointSchema.optional(),
  city: z.string().trim().max(120).optional(),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Donor consent is required to register' }),
  }),
  lastDonationDate: z.string().datetime().optional(),
});

// ---------------------------------------------------------------------------
// Hospitals
// ---------------------------------------------------------------------------

export const hospitalSearchQuerySchema = z.object({
  location: geoPointSchema.optional(),
  city: z.string().trim().max(120).optional(),
  postcode: z.string().trim().max(12).optional(),
  radiusKm: z.coerce.number().min(1).max(200).default(25),
  category: bedCategorySchema.optional(),
  requireAvailable: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------------------------------------------------------------------------
// MEDASTER AI
// ---------------------------------------------------------------------------

export const sendAiMessageSchema = z.object({
  conversationId: z.string().optional(),
  content: z.string().trim().min(1, 'Message cannot be empty').max(4000),
  attachments: z
    .array(
      z.object({
        kind: z.enum(['IMAGE', 'DOCUMENT']),
        fileName: z.string().max(255),
        mimeType: z.string().max(120),
        dataBase64: z.string().max(15_000_000),
      }),
    )
    .max(3)
    .optional(),
});

export const explainPrescriptionSchema = z.object({
  fileName: z.string().max(255),
  mimeType: z.string().max(120),
  dataBase64: z.string().max(15_000_000),
});

export const explainMedicineSchema = z.object({
  query: z.string().trim().min(1).max(200),
  imageBase64: z.string().max(15_000_000).optional(),
  imageMimeType: z.string().max(120).optional(),
});

// ---------------------------------------------------------------------------
// Doctor Near You
// ---------------------------------------------------------------------------

export const doctorSearchQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  city: z.string().trim().max(120).optional(),
  speciality: z.string().trim().max(120).optional(),
  query: z.string().trim().max(200).optional(),
  radiusKm: z.coerce.number().min(1).max(200).default(25),
  requireAccepting: booleanQuerySchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const doctorQualificationSchema = z.object({
  degree: z.string().trim().min(1, 'Degree is required').max(120),
  institution: z.string().trim().max(200).optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
});

export const upsertDoctorSchema = z.object({
  fullName: z.string().trim().min(2, 'Doctor name is required').max(160),
  registrationNumber: z.string().trim().max(80).optional(),
  registrationCouncil: z.string().trim().max(160).optional(),
  registrationSource: z.string().trim().max(120).optional(),
  registrationSourceUrl: z.string().url().max(500).optional(),
  qualifications: z.array(doctorQualificationSchema).max(20).optional(),
  specialities: z.array(z.string().trim().max(120)).max(20).optional(),
  yearsExperience: z.coerce.number().int().min(0).max(80).optional(),
  languages: z.array(z.string().trim().max(60)).max(20).optional(),
  bio: z.string().trim().max(2000).optional(),
  clinicName: z.string().trim().max(200).optional(),
  addressLine: z.string().trim().max(300).optional(),
  city: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  postcode: z.string().trim().max(12).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  phone: phoneSchema.optional(),
  consultationFee: z.coerce.number().min(0).max(1_000_000).optional(),
  isAcceptingAppointments: z.boolean().optional(),
});

export const upsertDoctorAvailabilitySchema = z.object({
  slots: z
    .array(
      z.object({
        id: z.string().optional(),
        dayOfWeek: z.coerce.number().int().min(0).max(6),
        startTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
        endTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
        slotMinutes: z.coerce.number().int().min(5).max(240).optional(),
        mode: z.enum(APPOINTMENT_MODES).optional(),
        capacity: z.coerce.number().int().min(1).max(200).optional(),
        source: z.string().trim().max(120).optional(),
      }),
    )
    .min(1, 'At least one availability slot is required')
    .max(50),
});

export const createAppointmentSchema = z.object({
  doctorId: z.string().trim().min(1, 'Select a doctor'),
  scheduledAt: z.string().datetime({ offset: true }),
  mode: z.enum(APPOINTMENT_MODES).optional(),
  reason: z.string().trim().max(500).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['CANCELLED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW']),
  reason: z.string().trim().max(500).optional(),
});

// ---------------------------------------------------------------------------
// Smart Diagnostic Finder
// ---------------------------------------------------------------------------

export const diagnosticSearchQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  city: z.string().trim().max(120).optional(),
  test: z.string().trim().max(160).optional(),
  category: z.string().trim().max(120).optional(),
  radiusKm: z.coerce.number().min(1).max(200).default(25),
  homeCollection: booleanQuerySchema.optional(),
  sort: z.enum(['price', 'distance']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const upsertLabSchema = z.object({
  name: z.string().trim().min(2, 'Lab name is required').max(200),
  addressLine: z.string().trim().max(300).optional(),
  city: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  postcode: z.string().trim().max(12).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  homeCollectionAvailable: z.boolean().optional(),
  homeCollectionFee: z.coerce.number().min(0).max(1_000_000).optional(),
  accreditations: z.array(z.string().trim().max(120)).max(20).optional(),
});

export const upsertDiagnosticTestSchema = z.object({
  labId: z.string().optional(),
  name: z.string().trim().min(2, 'Test name is required').max(200),
  slug: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  sampleType: z.string().trim().max(80).optional(),
  fastingRequired: z.boolean().optional(),
  reportTatHours: z.coerce.number().int().min(0).max(2000).optional(),
});

export const upsertTestPriceSchema = z.object({
  labId: z.string().trim().min(1),
  testId: z.string().trim().min(1),
  amount: z.coerce.number().min(0).max(1_000_000, 'Amount looks too large'),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  source: z.string().trim().max(160).optional(),
  sourceUrl: z.string().url().max(500).optional(),
});

export const createDiagnosticBookingSchema = z.object({
  labId: z.string().trim().min(1, 'Select a lab'),
  testIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one test').max(20),
  scheduledAt: z.string().datetime({ offset: true }),
  collectionMode: z.enum(COLLECTION_MODES).optional(),
  addressLine: z.string().trim().max(300).optional(),
  location: geoPointSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateDiagnosticBookingStatusSchema = z.object({
  status: z.enum(['CANCELLED', 'SAMPLE_COLLECTED', 'REPORT_READY']),
  reason: z.string().trim().max(500).optional(),
});

export { DIAGNOSTIC_BOOKING_STATUSES };

// ---------------------------------------------------------------------------
// Family health mode, reminders, timeline & emergency health ID
// ---------------------------------------------------------------------------

export const createFamilyMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'Name is required').max(120),
  relation: z.enum(FAMILY_RELATIONS),
  dateOfBirth: z.string().datetime({ offset: true }).optional(),
  gender: genderSchema.optional(),
  bloodGroup: bloodGroupSchema.optional(),
  allergies: z.array(z.string().trim().max(120)).max(30).optional(),
  conditions: z.array(z.string().trim().max(120)).max(30).optional(),
  emergencyContactPhone: phoneSchema.optional(),
  avatarUrl: z.string().url().max(500).optional(),
});

export const upsertReminderSchema = z.object({
  medicineName: z.string().trim().min(1, 'Medicine name is required').max(200),
  dosage: z.string().trim().max(120).optional(),
  instructions: z.string().trim().max(500).optional(),
  frequency: z.enum(REMINDER_FREQUENCIES).optional(),
  times: z.array(z.string().trim().regex(/^\d{2}:\d{2}$/, 'Use HH:MM')).max(12).optional(),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).max(7).optional(),
  startDate: z.string().datetime({ offset: true }),
  endDate: z.string().datetime({ offset: true }).optional(),
  familyMemberId: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const logTimelineEventSchema = z.object({
  kind: z.enum(TIMELINE_EVENT_KINDS),
  title: z.string().trim().min(1, 'Title is required').max(200),
  summary: z.string().trim().max(2000).optional(),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  familyMemberId: z.string().optional(),
  data: z.record(z.unknown()).optional(),
});

export const timelineQuerySchema = z.object({
  familyMemberId: z.string().optional(),
  kind: z.enum(TIMELINE_EVENT_KINDS).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const emergencyHealthIdSchema = z.object({
  bloodGroup: bloodGroupSchema.optional(),
  allergies: z.array(z.string().trim().max(120)).max(30).optional(),
  conditions: z.array(z.string().trim().max(120)).max(30).optional(),
  medications: z.array(z.string().trim().max(120)).max(50).optional(),
  organDonor: z.boolean().optional(),
  contacts: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(120),
        phone: phoneSchema,
        relationship: z.string().trim().max(60).optional(),
      }),
    )
    .max(5)
    .optional(),
  isActive: z.boolean().optional(),
  accessPin: z.string().trim().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits').optional(),
  expiresAt: z.string().datetime({ offset: true }).optional(),
});

export const consentUpdateSchema = z.object({
  scope: z.enum(CONSENT_SCOPES),
  granted: z.boolean(),
  version: z.string().trim().max(40).optional(),
});

// ---------------------------------------------------------------------------
// List / pagination
// ---------------------------------------------------------------------------

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().max(60).optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SaveEmergencyProfileInput = z.infer<typeof saveEmergencyProfileSchema>;
export type TriggerEmergencyInput = z.infer<typeof triggerEmergencySchema>;
export type BloodSearchQueryInput = z.infer<typeof bloodSearchQuerySchema>;
export type CreateBloodRequestInput = z.infer<typeof createBloodRequestSchema>;
export type RegisterDonorInput = z.infer<typeof registerDonorSchema>;
export type SendAiMessageInput = z.infer<typeof sendAiMessageSchema>;
export type DoctorSearchQueryInput = z.infer<typeof doctorSearchQuerySchema>;
export type UpsertDoctorInput = z.infer<typeof upsertDoctorSchema>;
export type UpsertDoctorAvailabilityInput = z.infer<typeof upsertDoctorAvailabilitySchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type DiagnosticSearchQueryInput = z.infer<typeof diagnosticSearchQuerySchema>;
export type UpsertLabInput = z.infer<typeof upsertLabSchema>;
export type UpsertDiagnosticTestInput = z.infer<typeof upsertDiagnosticTestSchema>;
export type UpsertTestPriceInput = z.infer<typeof upsertTestPriceSchema>;
export type CreateDiagnosticBookingInput = z.infer<typeof createDiagnosticBookingSchema>;
export type UpdateDiagnosticBookingStatusInput = z.infer<typeof updateDiagnosticBookingStatusSchema>;
export type CreateFamilyMemberInput = z.infer<typeof createFamilyMemberSchema>;
export type UpsertReminderInput = z.infer<typeof upsertReminderSchema>;
export type LogTimelineEventInput = z.infer<typeof logTimelineEventSchema>;
export type TimelineQueryInput = z.infer<typeof timelineQuerySchema>;
export type EmergencyHealthIdInputSchema = z.infer<typeof emergencyHealthIdSchema>;
export type ConsentUpdateInput = z.infer<typeof consentUpdateSchema>;
