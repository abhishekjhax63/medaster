import type {
  AiMessageKind,
  AiMessageRole,
  AlertLanguage,
  AppointmentMode,
  AppointmentStatus,
  BedCategory,
  BedDataSource,
  BedState,
  BloodComponent,
  BloodGroup,
  BloodRequestStatus,
  CollectionMode,
  ConsentScope,
  DiagnosticBookingStatus,
  DiagnosticReportStatus,
  EmergencyEventStatus,
  EmergencyTriggerType,
  FamilyRelation,
  FreshnessLevel,
  Gender,
  IntegrationStatus,
  NotificationChannel,
  NotificationStatus,
  PlatformMode,
  PriceVerificationStatus,
  RecordDataSource,
  RecordVerificationStatus,
  ReminderFrequency,
  SensorSensitivity,
  StockStatus,
  TimelineEventKind,
  UserRole,
  VerificationStatus,
} from './enums.js';

/** ISO-8601 timestamp string. */
export type IsoDateTime = string;

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface GeoAddress {
  formatted: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

/** A place result from the provider-independent location adapter. */
export interface PlaceResult {
  id: string;
  name: string;
  address: GeoAddress;
  location: GeoPoint;
  categories?: string[];
  /** Only present when the map provider exposes it (Geoapify/OSM listings). */
  phone?: string;
  distanceMeters?: number;
  provider: 'geoapify' | 'google' | 'mapbox' | 'osm' | 'none';
}

/** Blood stock reported to MEDASTER by a facility that shares this location. */
export interface FacilityBloodAvailability {
  /** Facility id in MEDASTER's registry (blood bank / hospital). */
  facilityId: string;
  facilityName: string;
  /** Groups with a reported, non-zero-or-zero count (only reported data). */
  groups: { bloodGroup: BloodGroup; unitsAvailable: number; stockStatus: StockStatus }[];
  lastUpdatedAt: IsoDateTime | null;
  /** True when at least one inventory row for this facility was reported. */
  reported: boolean;
}

/** A real, map-directory facility near a point — not a live-stock record. */
export interface NearbyFacility {
  id: string;
  name: string;
  address: string;
  location: GeoPoint;
  distanceMeters: number | null;
  categories: string[];
  phone?: string;
  kind: 'HOSPITAL' | 'CLINIC' | 'PHARMACY' | 'FACILITY';
  /** Blood stock reported by a MEDASTER-registered facility at this location, when available. */
  blood?: FacilityBloodAvailability;
}

/**
 * Directory results for facilities around a point. These come from map data,
 * so they are clearly labelled as a directory — availability is never implied.
 */
export interface NearbyFacilityResponse {
  items: NearbyFacility[];
  radiusKm: number;
  provider: string;
  /** False when no map provider key is configured (nothing could be fetched). */
  configured: boolean;
  notice: string;
}

export interface DistanceMatrixEntry {
  from: GeoPoint;
  to: GeoPoint;
  distanceMeters: number;
  durationSeconds?: number;
}

// ---------------------------------------------------------------------------
// Auth & users
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  isPhoneVerified: boolean;
  isEmailVerified: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  dateOfBirth: IsoDateTime | null;
  gender: Gender | null;
  avatarUrl: string | null;
  address: GeoAddress | null;
  location: GeoPoint | null;
  preferredLanguage: AlertLanguage;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: IsoDateTime;
  user: User;
  profile: UserProfile | null;
}

// ---------------------------------------------------------------------------
// Emergency
// ---------------------------------------------------------------------------

export interface EmergencyContact {
  id: string;
  emergencyProfileId: string;
  name: string;
  phone: string;
  relationship: string | null;
  isVerified: boolean;
  priority: number;
  createdAt: IsoDateTime;
}

export interface EmergencyProfile {
  id: string;
  userId: string;
  fullName: string;
  mobileNumber: string;
  alertLanguage: AlertLanguage;
  alertMessage: string;
  sirenId: string;
  sensitivity: SensorSensitivity;
  locationPermissionGranted: boolean;
  testModeEnabled: boolean;
  featureEnabled: boolean;
  setupCompletedAt: IsoDateTime | null;
  contacts: EmergencyContact[];
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface EmergencyNotificationRecord {
  id: string;
  emergencyEventId: string;
  contactId: string | null;
  channel: NotificationChannel;
  recipient: string;
  status: NotificationStatus;
  providerMessageId: string | null;
  retryCount: number;
  error: string | null;
  sentAt: IsoDateTime | null;
  deliveredAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

export interface EmergencyEvent {
  id: string;
  userId: string;
  triggerType: EmergencyTriggerType;
  status: EmergencyEventStatus;
  isTest: boolean;
  detectedAt: IsoDateTime;
  cancelledAt: IsoDateTime | null;
  resolvedAt: IsoDateTime | null;
  location: GeoPoint | null;
  locationAccuracyMeters: number | null;
  resolvedAddress: string | null;
  mapLink: string | null;
  alertMessage: string | null;
  notifications: EmergencyNotificationRecord[];
}

// ---------------------------------------------------------------------------
// Bloodbank
// ---------------------------------------------------------------------------

export interface BloodBank {
  id: string;
  name: string;
  licenseNumber: string | null;
  phone: string;
  email: string | null;
  address: GeoAddress;
  location: GeoPoint;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  openingHours: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface BloodInventoryItem {
  id: string;
  bloodBankId: string;
  bloodBankName?: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsAvailable: number;
  stockStatus: StockStatus;
  expiresAt: IsoDateTime | null;
  lastUpdatedAt: IsoDateTime;
  /** True when the record is considered fresh enough to be shown as live. */
  isFresh: boolean;
  source: 'MANUAL' | 'HIS' | 'API' | 'DEMO';
  verificationStatus: VerificationStatus;
}

export interface BloodDonor {
  id: string;
  userId: string | null;
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  location: GeoPoint | null;
  city: string | null;
  isAvailable: boolean;
  consentGiven: boolean;
  verificationStatus: VerificationStatus;
  lastDonationDate: IsoDateTime | null;
  distanceMeters?: number;
  createdAt: IsoDateTime;
}

export interface BloodRequest {
  id: string;
  requesterUserId: string;
  patientName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  hospitalId: string | null;
  hospitalName: string | null;
  contactName: string;
  contactPhone: string;
  urgency: 'NORMAL' | 'URGENT' | 'CRITICAL';
  status: BloodRequestStatus;
  location: GeoPoint | null;
  notes: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Hospitals & beds
// ---------------------------------------------------------------------------

export interface Hospital {
  id: string;
  name: string;
  registrationNumber: string | null;
  phone: string;
  emergencyPhone: string | null;
  email: string | null;
  address: GeoAddress;
  location: GeoPoint;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  hasLiveBedIntegration: boolean;
  bedIntegrationStatus: IntegrationStatus;
  lastSyncedAt: IsoDateTime | null;
  distanceMeters?: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface HospitalWard {
  id: string;
  hospitalId: string;
  name: string;
  category: BedCategory;
  floor: string | null;
  createdAt: IsoDateTime;
}

export interface HospitalBed {
  id: string;
  hospitalId: string;
  wardId: string;
  wardName?: string;
  label: string;
  category: BedCategory;
  state: BedState;
  source: BedDataSource;
  confidence: number | null;
  lastVerifiedByStaffId: string | null;
  lastUpdatedAt: IsoDateTime;
}

export interface BedAvailabilitySummary {
  hospitalId: string;
  category: BedCategory;
  total: number;
  available: number;
  occupied: number;
  reserved: number;
  awaitingCleaning: number;
  unavailable: number;
  unknown: number;
  source: BedDataSource;
  confidence: number | null;
  lastUpdatedAt: IsoDateTime | null;
}

export interface BedStatusHistoryEntry {
  id: string;
  bedId: string;
  previousState: BedState | null;
  newState: BedState;
  source: BedDataSource;
  changedByUserId: string | null;
  confidence: number | null;
  note: string | null;
  createdAt: IsoDateTime;
}

export interface HospitalIntegration {
  id: string;
  hospitalId: string;
  kind: 'HIS' | 'CCTV';
  label: string;
  status: IntegrationStatus;
  endpointUrl: string | null;
  hasCredentials: boolean;
  lastSyncAt: IsoDateTime | null;
  lastErrorMessage: string | null;
  createdAt: IsoDateTime;
}

export interface CctvCameraConfig {
  id: string;
  hospitalId: string;
  wardId: string | null;
  label: string;
  /** Stream URLs are NEVER returned to clients — only a boolean reveal. */
  hasStreamUrl: boolean;
  status: IntegrationStatus;
  bedZonesConfigured: boolean;
  calibrationsetAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// MEDASTER AI
// ---------------------------------------------------------------------------

export interface AiConversation {
  id: string;
  userId: string;
  title: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  lastMessagePreview?: string;
}

export interface AiMessageAttachment {
  id: string;
  kind: 'IMAGE' | 'DOCUMENT';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface AiMessage {
  id: string;
  conversationId: string;
  role: AiMessageRole;
  kind: AiMessageKind;
  content: string;
  attachments: AiMessageAttachment[];
  /** Safety metadata attached to assistant responses. */
  safety?: AiSafetyMeta;
  createdAt: IsoDateTime;
}

export interface AiSafetyMeta {
  isMedicalAdvice: boolean;
  disclaimer: string;
  urgency: 'NONE' | 'SOON' | 'URGENT';
  warnings: string[];
}

export interface PrescriptionMedicineRow {
  medicineName: string | null;
  strength: string | null;
  instructions: string | null;
  frequency: string | null;
  duration: string | null;
  confidence: number;
  uncertain: boolean;
}

export interface PrescriptionExtraction {
  id: string;
  documentId: string;
  rawText: string;
  medicines: PrescriptionMedicineRow[];
  doctorInstructions: string | null;
  ocrProvider: string;
  confidence: number | null;
  /** Present when the extraction could not be completed (e.g. provider missing). */
  notice?: string | null;
  isDemo?: boolean;
  createdAt: IsoDateTime;
}

export interface MedicalDocument {
  id: string;
  userId: string;
  kind: 'PRESCRIPTION' | 'MEDICINE' | 'LAB_REPORT' | 'OTHER';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: IsoDateTime;
}

export interface MedicineInfo {
  query: string;
  genericName: string | null;
  brandNames: string[];
  commonUse: string | null;
  strength: string | null;
  commonSideEffects: string[];
  precautions: string[];
  storage: string | null;
  interactions: string[];
  source: string;
  confidence: number;
  uncertain: boolean;
}

// ---------------------------------------------------------------------------
// Platform
// ---------------------------------------------------------------------------

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  isRead: boolean;
  data: Record<string, unknown> | null;
  createdAt: IsoDateTime;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorRole: UserRole | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: IsoDateTime;
}

export interface PlatformStatus {
  mode: PlatformMode;
  integrations: {
    location: IntegrationStatus;
    ai: IntegrationStatus;
    sms: IntegrationStatus;
    push: IntegrationStatus;
    storage: IntegrationStatus;
    redis: IntegrationStatus;
  };
  providers: {
    location: string;
    ai: string;
    sms: string;
    storage: string;
  };
  generatedAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Provenance (the honesty contract applied to every dynamic record)
// ---------------------------------------------------------------------------

/**
 * Every dynamic record shown to a user carries where it came from and how
 * fresh/verified it is. Missing data is rendered as missing, never invented.
 */
export interface Provenance {
  source: string;
  sourceUrl: string | null;
  verificationStatus: RecordVerificationStatus;
  lastUpdatedAt: IsoDateTime | null;
  freshness: FreshnessLevel;
  /** True when the record was produced by the labelled demonstration seed. */
  isDemo: boolean;
}

// ---------------------------------------------------------------------------
// Doctor Near You
// ---------------------------------------------------------------------------

export interface DoctorQualification {
  degree: string;
  institution: string | null;
  year: number | null;
}

export interface Doctor {
  id: string;
  userId: string | null;
  fullName: string;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  registrationVerified: boolean;
  registrationSource: string | null;
  qualifications: DoctorQualification[];
  specialities: string[];
  yearsExperience: number | null;
  languages: string[];
  bio: string | null;
  hospitalId: string | null;
  clinicName: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
  location: GeoPoint | null;
  phone: string | null;
  consultationFee: number | null;
  currency: string;
  isAcceptingAppointments: boolean;
  isActive: boolean;
  verificationStatus: RecordVerificationStatus;
  provenance: Provenance;
}

export interface DoctorAvailabilitySlot {
  id: string;
  doctorId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  mode: AppointmentMode;
  capacity: number | null;
  source: string;
  lastConfirmedAt: IsoDateTime | null;
}

export interface DoctorSearchResultItem extends Doctor {
  distanceMeters: number | null;
  /** Where this listing came from — OSM directory vs a platform record. */
  dataSource: RecordDataSource;
}

export interface Appointment {
  id: string;
  userId: string;
  doctorId: string;
  doctorName: string;
  scheduledAt: IsoDateTime;
  durationMinutes: number;
  mode: AppointmentMode;
  status: AppointmentStatus;
  reason: string | null;
  /** Only set when a real schedule source accepted the booking. */
  confirmationSource: string | null;
  confirmationCode: string | null;
  confirmedAt: IsoDateTime | null;
  cancelledAt: IsoDateTime | null;
  cancellationReason: string | null;
  notes: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Smart Diagnostic Finder
// ---------------------------------------------------------------------------

export interface DiagnosticTest {
  id: string;
  labId: string | null;
  name: string;
  slug: string;
  category: string | null;
  description: string | null;
  sampleType: string | null;
  fastingRequired: boolean;
  reportTatHours: number | null;
  isActive: boolean;
  provenance: Provenance;
}

export interface ProviderTestPrice {
  id: string;
  labId: string;
  testId: string;
  amount: number;
  currency: string;
  /** Only present when the price has a real, reviewable source. */
  source: string | null;
  sourceUrl: string | null;
  effectiveFrom: IsoDateTime | null;
  effectiveTo: IsoDateTime | null;
  verificationStatus: PriceVerificationStatus;
  verifiedAt: IsoDateTime | null;
  capturedAt: IsoDateTime;
}

export interface DiagnosticLab {
  id: string;
  name: string;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
  location: GeoPoint | null;
  phone: string | null;
  email: string | null;
  homeCollectionAvailable: boolean;
  homeCollectionFee: number | null;
  accreditations: string[];
  isActive: boolean;
  verificationStatus: RecordVerificationStatus;
  provenance: Provenance;
}

export interface DiagnosticLabSearchItem extends DiagnosticLab {
  distanceMeters: number | null;
  testCount: number;
  /** Cheapest verified price across the lab's catalog, or null when unknown. */
  cheapestVerifiedPrice: number | null;
}

export interface DiagnosticPackage {
  id: string;
  labId: string;
  name: string;
  description: string | null;
  testIds: string[];
  amount: number | null;
  currency: string;
  verificationStatus: PriceVerificationStatus;
  source: string | null;
  sourceUrl: string | null;
}

/** A test priced at a specific lab — the unit shown in price comparison. */
export interface DiagnosticPriceOption {
  labId: string;
  labName: string;
  labCity: string | null;
  distanceMeters: number | null;
  testId: string;
  testName: string;
  amount: number | null;
  currency: string;
  price: ProviderTestPrice | null;
  homeCollectionAvailable: boolean;
  homeCollectionFee: number | null;
}

export interface DiagnosticBooking {
  id: string;
  userId: string;
  labId: string;
  labName: string;
  scheduledAt: IsoDateTime;
  collectionMode: CollectionMode;
  status: DiagnosticBookingStatus;
  addressLine: string | null;
  location: GeoPoint | null;
  totalAmount: number | null;
  currency: string;
  confirmationSource: string | null;
  confirmationCode: string | null;
  confirmedAt: IsoDateTime | null;
  cancelledAt: IsoDateTime | null;
  notes: string | null;
  items: { testId: string; testName: string; amount: number | null; currency: string }[];
  report: DiagnosticReport | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface DiagnosticReport {
  id: string;
  bookingId: string;
  labId: string;
  status: DiagnosticReportStatus;
  /** A report is only served when a real file/structured source exists. */
  fileDocumentId: string | null;
  summary: Record<string, unknown> | null;
  reportedAt: IsoDateTime | null;
  verificationStatus: RecordVerificationStatus;
  source: string | null;
}

// ---------------------------------------------------------------------------
// Family health mode, reminders, timeline & emergency health ID
// ---------------------------------------------------------------------------

export interface FamilyMember {
  id: string;
  ownerUserId: string;
  linkedUserId: string | null;
  fullName: string;
  relation: FamilyRelation;
  dateOfBirth: IsoDateTime | null;
  gender: Gender | null;
  bloodGroup: BloodGroup | null;
  identityMasked: boolean;
  allergies: string[];
  conditions: string[];
  emergencyContactPhone: string | null;
  avatarUrl: string | null;
  consentVersion: string | null;
  consentedAt: IsoDateTime | null;
  isActive: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface MedicineReminder {
  id: string;
  userId: string;
  familyMemberId: string | null;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  frequency: ReminderFrequency;
  times: string[];
  daysOfWeek: number[];
  startDate: IsoDateTime;
  endDate: IsoDateTime | null;
  isActive: boolean;
  lastTakenAt: IsoDateTime | null;
  lastNotifiedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface HealthTimelineEvent {
  id: string;
  userId: string;
  familyMemberId: string | null;
  kind: TimelineEventKind;
  title: string;
  summary: string | null;
  occurredAt: IsoDateTime;
  sourceType: string | null;
  sourceId: string | null;
  data: Record<string, unknown> | null;
  createdAt: IsoDateTime;
}

export interface EmergencyHealthId {
  id: string;
  userId: string;
  publicToken: string;
  bloodGroup: BloodGroup | null;
  allergies: string[];
  conditions: string[];
  medications: string[];
  organDonor: boolean;
  contacts: { name: string; phone: string; relationship: string | null }[];
  isActive: boolean;
  /** Whether an access PIN is required (the PIN itself is never returned). */
  pinRequired: boolean;
  expiresAt: IsoDateTime | null;
  lastAccessedAt: IsoDateTime | null;
  updatedAt: IsoDateTime;
}

/** Public view of an emergency health ID resolved by token — no private fields. */
export interface PublicEmergencyHealthId {
  publicToken: string;
  bloodGroup: BloodGroup | null;
  allergies: string[];
  conditions: string[];
  medications: string[];
  organDonor: boolean;
  contacts: { name: string; phone: string; relationship: string | null }[];
  displayName: string | null;
  updatedAt: IsoDateTime;
  notice: string;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  scope: ConsentScope;
  granted: boolean;
  version: string | null;
  grantedAt: IsoDateTime | null;
  revokedAt: IsoDateTime | null;
  updatedAt: IsoDateTime;
}
