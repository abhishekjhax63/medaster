/**
 * MEDASTER — Shared enums and value sets.
 * String-literal unions are used (instead of TS `enum`) so values serialise
 * predictably over REST/JSON and remain stable across web, api and mobile.
 */

export const USER_ROLES = [
  'PATIENT',
  'DONOR',
  'DOCTOR',
  'HOSPITAL_ADMIN',
  'HOSPITAL_STAFF',
  'BLOOD_BANK_ADMIN',
  'DIAGNOSTIC_ADMIN',
  'PLATFORM_ADMIN',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = [
  'WHOLE_BLOOD',
  'PACKED_RED_CELLS',
  'PLATELETS',
  'PLASMA',
  'CRYOPRECIPITATE',
] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const BLOOD_COMPONENT_LABELS: Record<BloodComponent, string> = {
  WHOLE_BLOOD: 'Whole Blood',
  PACKED_RED_CELLS: 'Packed Red Blood Cells',
  PLATELETS: 'Platelets',
  PLASMA: 'Plasma',
  CRYOPRECIPITATE: 'Cryoprecipitate',
};

export const STOCK_STATUSES = ['AVAILABLE', 'LOW', 'CRITICAL', 'OUT_OF_STOCK', 'UNKNOWN'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const VERIFICATION_STATUSES = ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const BLOOD_REQUEST_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'CONTACTED',
  'FULFILLED',
  'CANCELLED',
] as const;
export type BloodRequestStatus = (typeof BLOOD_REQUEST_STATUSES)[number];

export const EMERGENCY_EVENT_STATUSES = [
  'DETECTED',
  'COUNTDOWN',
  'CANCELLED',
  'DISPATCHING',
  'DISPATCHED',
  'PARTIALLY_DELIVERED',
  'SIMULATED',
  'FAILED',
  'RESOLVED',
] as const;
export type EmergencyEventStatus = (typeof EMERGENCY_EVENT_STATUSES)[number];

export const EMERGENCY_TRIGGER_TYPES = [
  'SHAKE_DETECTED',
  'MANUAL_SOS',
  'TEST',
  'FALLBACK_CALL_LINK',
] as const;
export type EmergencyTriggerType = (typeof EMERGENCY_TRIGGER_TYPES)[number];

export const NOTIFICATION_CHANNELS = ['SMS', 'PUSH', 'EMAIL', 'IN_APP'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = [
  'PENDING',
  'SENT',
  'DELIVERED',
  /** Demo/Test Mode only — no real message was transmitted. Never shown as delivered. */
  'SIMULATED',
  'FAILED',
  'RETRYING',
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const BED_CATEGORIES = [
  'GENERAL',
  'ICU',
  'EMERGENCY',
  'PRIVATE',
  'PEDIATRIC',
  'MATERNITY',
  'OTHER',
] as const;
export type BedCategory = (typeof BED_CATEGORIES)[number];

export const BED_CATEGORY_LABELS: Record<BedCategory, string> = {
  GENERAL: 'General Ward',
  ICU: 'ICU',
  EMERGENCY: 'Emergency',
  PRIVATE: 'Private Room',
  PEDIATRIC: 'Pediatric',
  MATERNITY: 'Maternity',
  OTHER: 'Other',
};

/** Occupancy states — a visible empty bed is NOT automatically "available". */
export const BED_STATES = [
  'OCCUPIED',
  'AVAILABLE',
  'AWAITING_CLEANING',
  'RESERVED',
  'UNAVAILABLE',
  'UNKNOWN',
] as const;
export type BedState = (typeof BED_STATES)[number];

export const BED_DATA_SOURCES = ['HIS', 'CCTV_VISION', 'MANUAL', 'DEMO'] as const;
export type BedDataSource = (typeof BED_DATA_SOURCES)[number];

export const INTEGRATION_STATUSES = [
  'NOT_CONNECTED',
  'CONNECTED',
  'DEGRADED',
  'ERROR',
] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const AI_MESSAGE_ROLES = ['USER', 'ASSISTANT', 'SYSTEM', 'TOOL'] as const;
export type AiMessageRole = (typeof AI_MESSAGE_ROLES)[number];

export const AI_MESSAGE_KINDS = ['TEXT', 'IMAGE', 'DOCUMENT', 'PRESCRIPTION', 'SYSTEM'] as const;
export type AiMessageKind = (typeof AI_MESSAGE_KINDS)[number];

/** Categories used by the Digital Health Locker. */
export const MEDICAL_DOCUMENT_KINDS = ['PRESCRIPTION', 'MEDICINE', 'LAB_REPORT', 'OTHER'] as const;
export type MedicalDocumentKind = (typeof MEDICAL_DOCUMENT_KINDS)[number];

export const PLATFORM_MODES = ['demo', 'production'] as const;
export type PlatformMode = (typeof PLATFORM_MODES)[number];

export const GENDERS = ['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED'] as const;
export type Gender = (typeof GENDERS)[number];

export const ALERT_LANGUAGES = ['en', 'hi', 'mr', 'ta', 'te', 'bn', 'kn'] as const;
export type AlertLanguage = (typeof ALERT_LANGUAGES)[number];

export const SENSOR_SENSITIVITY_LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type SensorSensitivity = (typeof SENSOR_SENSITIVITY_LEVELS)[number];

// ---------------------------------------------------------------------------
// Doctors & appointments (Doctor Near You)
// ---------------------------------------------------------------------------

export const APPOINTMENT_STATUSES = [
  'REQUESTED',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_MODES = ['IN_PERSON', 'VIDEO', 'BOTH'] as const;
export type AppointmentMode = (typeof APPOINTMENT_MODES)[number];

/**
 * Directory records are never presented as verified without a real source.
 * UNVERIFIED = listed from open data; PARTNER_CONFIRMED = confirmed by the provider.
 */
export const RECORD_VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'PARTIALLY_VERIFIED',
  'VERIFIED',
  'PARTNER_CONFIRMED',
  'REJECTED',
] as const;
export type RecordVerificationStatus = (typeof RECORD_VERIFICATION_STATUSES)[number];

/** Where a directory record came from — shown to the user, never hidden. */
export const RECORD_DATA_SOURCES = ['PLATFORM', 'OSM', 'PARTNER', 'HIS'] as const;
export type RecordDataSource = (typeof RECORD_DATA_SOURCES)[number];

// ---------------------------------------------------------------------------
// Diagnostics (Smart Diagnostic Finder)
// ---------------------------------------------------------------------------

export const DIAGNOSTIC_BOOKING_STATUSES = [
  'REQUESTED',
  'CONFIRMED',
  'SAMPLE_COLLECTED',
  'REPORT_READY',
  'CANCELLED',
] as const;
export type DiagnosticBookingStatus = (typeof DIAGNOSTIC_BOOKING_STATUSES)[number];

export const COLLECTION_MODES = ['LAB_VISIT', 'HOME_COLLECTION'] as const;
export type CollectionMode = (typeof COLLECTION_MODES)[number];

export const DIAGNOSTIC_REPORT_STATUSES = ['PENDING', 'READY', 'DELIVERED', 'AMENDED'] as const;
export type DiagnosticReportStatus = (typeof DIAGNOSTIC_REPORT_STATUSES)[number];

/**
 * Price integrity: a price is only VERIFIED when amount + source + capture date
 * all exist. Prices go STALE as they age and are never shown as current.
 */
export const PRICE_VERIFICATION_STATUSES = ['UNVERIFIED', 'VERIFIED', 'STALE', 'REJECTED'] as const;
export type PriceVerificationStatus = (typeof PRICE_VERIFICATION_STATUSES)[number];

// ---------------------------------------------------------------------------
// Family health mode, reminders, timeline, emergency health ID
// ---------------------------------------------------------------------------

export const FAMILY_RELATIONS = ['SELF', 'SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'OTHER'] as const;
export type FamilyRelation = (typeof FAMILY_RELATIONS)[number];

export const REMINDER_FREQUENCIES = ['DAILY', 'WEEKLY', 'CUSTOM'] as const;
export type ReminderFrequency = (typeof REMINDER_FREQUENCIES)[number];

export const TIMELINE_EVENT_KINDS = [
  'CONSULTATION',
  'DIAGNOSTIC',
  'PRESCRIPTION',
  'VACCINATION',
  'EMERGENCY',
  'VITALS',
  'ADMISSION',
  'MEDICINE',
  'NOTE',
] as const;
export type TimelineEventKind = (typeof TIMELINE_EVENT_KINDS)[number];

export const CONSENT_SCOPES = [
  'FAMILY_SHARING',
  'EMERGENCY_ACCESS',
  'DATA_PROCESSING',
  'LOCATION',
] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

/** Shared freshness ladder used for any time-sensitive record. */
export const FRESHNESS_LEVELS = ['LIVE', 'RECENT', 'STALE', 'OUTDATED', 'UNKNOWN'] as const;
export type FreshnessLevel = (typeof FRESHNESS_LEVELS)[number];

/** Role → permission matrix used by the API for server-side authorization. */
export const PERMISSIONS = {
  MANAGE_OWN_PROFILE: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_OWN_EMERGENCY: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  CREATE_BLOOD_REQUEST: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_STAFF', 'HOSPITAL_ADMIN', 'PLATFORM_ADMIN'],
  REGISTER_AS_DONOR: ['PATIENT', 'DONOR'],
  USE_MEDA_AI: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_OWN_HOSPITAL: ['HOSPITAL_ADMIN'],
  VIEW_OWN_HOSPITAL_BEDS: ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'],
  CORRECT_BED_STATE: ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'],
  MANAGE_HOSPITAL_STAFF: ['HOSPITAL_ADMIN'],
  MANAGE_BLOOD_INVENTORY: ['BLOOD_BANK_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_ALL_USERS: ['PLATFORM_ADMIN'],
  MANAGE_PLATFORMS_SETTINGS: ['PLATFORM_ADMIN'],
  VIEW_AUDIT_LOGS: ['PLATFORM_ADMIN', 'HOSPITAL_ADMIN'],
  VIEW_PLATFORM_ANALYTICS: ['PLATFORM_ADMIN'],
  BOOK_APPOINTMENT: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_DOCTOR_PROFILE: ['DOCTOR', 'PLATFORM_ADMIN'],
  BOOK_DIAGNOSTIC: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_DIAGNOSTIC_LAB: ['DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_FAMILY: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_REMINDERS: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
  MANAGE_OWN_HEALTH_ID: ['PATIENT', 'DONOR', 'DOCTOR', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'BLOOD_BANK_ADMIN', 'DIAGNOSTIC_ADMIN', 'PLATFORM_ADMIN'],
} as const satisfies Record<string, readonly UserRole[]>;

export type Permission = keyof typeof PERMISSIONS;
