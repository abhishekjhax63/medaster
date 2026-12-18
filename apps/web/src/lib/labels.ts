import type {
  AppointmentMode,
  AppointmentStatus,
  CollectionMode,
  ConsentScope,
  DiagnosticBookingStatus,
  FamilyRelation,
  FreshnessLevel,
  RecordDataSource,
  RecordVerificationStatus,
  ReminderFrequency,
  TimelineEventKind,
} from '@medaster/shared-types';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent' | 'navy';

const titleCase = (value: string): string =>
  value.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

/* ------------------------------------------------------------------ */
/* Appointment                                                         */
/* ------------------------------------------------------------------ */

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  REQUESTED: 'Requested',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
};

export function appointmentStatusTone(s: AppointmentStatus): Tone {
  switch (s) {
    case 'CONFIRMED':
      return 'success';
    case 'CHECKED_IN':
      return 'info';
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
      return 'neutral';
    case 'NO_SHOW':
      return 'danger';
    default:
      return 'warning';
  }
}

export const appointmentModeLabel = (m: AppointmentMode): string =>
  m === 'IN_PERSON' ? 'In person' : m === 'VIDEO' ? 'Video consult' : 'In person or video';

/* ------------------------------------------------------------------ */
/* Verification / freshness / provenance                               */
/* ------------------------------------------------------------------ */

export const verificationLabel = (s: RecordVerificationStatus): string => {
  switch (s) {
    case 'VERIFIED':
      return 'Verified';
    case 'PARTNER_CONFIRMED':
      return 'Partner confirmed';
    case 'PARTIALLY_VERIFIED':
      return 'Partly verified';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Unverified';
  }
};

export function verificationTone(s: RecordVerificationStatus): Tone {
  switch (s) {
    case 'VERIFIED':
    case 'PARTNER_CONFIRMED':
      return 'success';
    case 'PARTIALLY_VERIFIED':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const verificationLabelPlain = (s: string): string =>
  verificationLabel(s as RecordVerificationStatus);

export const freshnessLabel = (f: FreshnessLevel): string => {
  switch (f) {
    case 'LIVE':
      return 'Live';
    case 'RECENT':
      return 'Recent';
    case 'STALE':
      return 'Stale';
    case 'OUTDATED':
      return 'Outdated';
    default:
      return 'Update time unknown';
  }
};

export function freshnessTone(f: FreshnessLevel): Tone {
  switch (f) {
    case 'LIVE':
      return 'success';
    case 'RECENT':
      return 'info';
    case 'STALE':
      return 'warning';
    case 'OUTDATED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const recordSourceLabel = (s: RecordDataSource): string => {
  switch (s) {
    case 'OSM':
      return 'OpenStreetMap';
    case 'HIS':
      return 'Hospital system (HIS)';
    case 'PARTNER':
      return 'Partner feed';
    default:
      return 'Platform record';
  }
};

export const recordSourceLabelPlain = (s: string): string => recordSourceLabel(s as RecordDataSource);

/* ------------------------------------------------------------------ */
/* Diagnostics                                                         */
/* ------------------------------------------------------------------ */

export const DIAGNOSTIC_BOOKING_STATUS_LABELS: Record<DiagnosticBookingStatus, string> = {
  REQUESTED: 'Requested',
  CONFIRMED: 'Confirmed',
  SAMPLE_COLLECTED: 'Sample collected',
  REPORT_READY: 'Report ready',
  CANCELLED: 'Cancelled',
};

export function diagnosticBookingStatusTone(s: DiagnosticBookingStatus): Tone {
  switch (s) {
    case 'CONFIRMED':
    case 'SAMPLE_COLLECTED':
      return 'info';
    case 'REPORT_READY':
      return 'success';
    case 'CANCELLED':
      return 'neutral';
    default:
      return 'warning';
  }
}

export const collectionModeLabel = (m: CollectionMode): string =>
  m === 'HOME_COLLECTION' ? 'Home collection' : 'Lab visit';

export const PRICE_STATUS_LABELS: Record<string, string> = {
  VERIFIED: 'Price verified',
  UNVERIFIED: 'Price unverified',
  STALE: 'Price may be outdated',
  REJECTED: 'Price rejected',
};

export function priceStatusTone(s: string): Tone {
  switch (s) {
    case 'VERIFIED':
      return 'success';
    case 'STALE':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

/* ------------------------------------------------------------------ */
/* Family / reminders / timeline / consent                             */
/* ------------------------------------------------------------------ */

export const FAMILY_RELATION_LABELS: Record<FamilyRelation, string> = {
  SELF: 'Self',
  SPOUSE: 'Spouse',
  CHILD: 'Child',
  PARENT: 'Parent',
  SIBLING: 'Sibling',
  OTHER: 'Other',
};

export const REMINDER_FREQUENCY_LABELS: Record<ReminderFrequency, string> = {
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  CUSTOM: 'Custom days',
};

export const TIMELINE_KIND_LABELS: Record<TimelineEventKind, string> = {
  CONSULTATION: 'Consultation',
  DIAGNOSTIC: 'Diagnostic',
  PRESCRIPTION: 'Prescription',
  VACCINATION: 'Vaccination',
  EMERGENCY: 'Emergency',
  VITALS: 'Vitals',
  ADMISSION: 'Admission',
  MEDICINE: 'Medicine',
  NOTE: 'Note',
};

export function timelineKindTone(k: TimelineEventKind): Tone {
  switch (k) {
    case 'EMERGENCY':
      return 'danger';
    case 'CONSULTATION':
      return 'info';
    case 'DIAGNOSTIC':
      return 'accent';
    case 'VACCINATION':
      return 'success';
    case 'PRESCRIPTION':
    case 'MEDICINE':
      return 'warning';
    default:
      return 'neutral';
  }
}

export const CONSENT_SCOPE_LABELS: Record<ConsentScope, string> = {
  FAMILY_SHARING: 'Share with family members',
  EMERGENCY_ACCESS: 'Emergency responder access',
  DATA_PROCESSING: 'Health data processing',
  LOCATION: 'Location for nearby services',
};

export const timelineKindLabel = (k: string): string =>
  TIMELINE_KIND_LABELS[k as TimelineEventKind] ?? titleCase(k);
