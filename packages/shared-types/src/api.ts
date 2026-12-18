import type {
  AiConversation,
  AiMessage,
  AppNotification,
  Appointment,
  AuditLogEntry,
  BedAvailabilitySummary,
  BloodBank,
  BloodDonor,
  BloodInventoryItem,
  BloodRequest,
  ConsentRecord,
  DiagnosticBooking,
  DiagnosticLab,
  DiagnosticLabSearchItem,
  DiagnosticPriceOption,
  DiagnosticReport,
  DiagnosticTest,
  Doctor,
  DoctorAvailabilitySlot,
  DoctorSearchResultItem,
  EmergencyEvent,
  EmergencyHealthId,
  EmergencyProfile,
  FamilyMember,
  GeoPoint,
  HealthTimelineEvent,
  Hospital,
  HospitalBed,
  IsoDateTime,
  MedicalDocument,
  MedicineInfo,
  MedicineReminder,
  PlatformStatus,
  PrescriptionExtraction,
  ProviderTestPrice,
  PublicEmergencyHealthId,
  User,
  UserProfile,
} from './entities.js';
import type {
  AiMessageKind,
  AiMessageRole,
  AlertLanguage,
  AppointmentMode,
  BedCategory,
  BloodComponent,
  BloodGroup,
  BloodRequestStatus,
  CollectionMode,
  ConsentScope,
  EmergencyEventStatus,
  EmergencyTriggerType,
  FamilyRelation,
  IntegrationStatus,
  MedicalDocumentKind,
  NotificationStatus,
  PlatformMode,
  ReminderFrequency,
  SensorSensitivity,
  StockStatus,
  TimelineEventKind,
  UserRole,
  VerificationStatus,
} from './enums.js';

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiFailure {
  ok: false;
  error: ApiError;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface RegisterRequest {
  fullName: string;
  email?: string;
  phone?: string;
  password?: string;
  role?: Extract<UserRole, 'PATIENT' | 'DONOR'>;
}

export interface LoginRequest {
  identifier: string; // email or phone
  password: string;
}

export interface OtpRequestRequest {
  identifier: string;
  purpose: 'LOGIN' | 'SIGNUP' | 'VERIFY_CONTACT' | 'RESET_PASSWORD';
}

export interface OtpVerifyRequest {
  identifier: string;
  code: string;
  purpose: 'LOGIN' | 'SIGNUP' | 'VERIFY_CONTACT' | 'RESET_PASSWORD';
}

/** Envelope returned by the OTP / password-reset request endpoints. */
export interface OtpDeliveryResponse {
  sent: boolean;
  simulated: boolean;
  deliveryStatus: 'SENT' | 'SIMULATED' | 'FAILED';
  channel: string;
  devCode?: string;
}

export interface PasswordResetRequestRequest {
  identifier: string;
}

export interface PasswordResetConfirmRequest {
  identifier: string;
  code: string;
  newPassword: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: User;
  profile: UserProfile | null;
}

export interface UpdateProfileRequest {
  fullName?: string;
  gender?: string;
  preferredLanguage?: AlertLanguage;
  address?: string;
  location?: GeoPoint;
  avatarUrl?: string;
}

// ---------------------------------------------------------------------------
// Emergency
// ---------------------------------------------------------------------------

export interface UpsertEmergencyContact {
  id?: string;
  name: string;
  phone: string;
  relationship?: string;
  priority: number;
}

export interface SaveEmergencyProfileRequest {
  fullName: string;
  mobileNumber: string;
  alertLanguage: AlertLanguage;
  alertMessage: string;
  sirenId: string;
  sensitivity: SensorSensitivity;
  locationPermissionGranted: boolean;
  testModeEnabled?: boolean;
  contacts: UpsertEmergencyContact[];
}

export interface TriggerEmergencyRequest {
  triggerType: 'SHAKE_DETECTED' | 'MANUAL_SOS' | 'TEST';
  location?: GeoPoint;
  locationAccuracyMeters?: number;
  resolvedAddress?: string;
  sensorMeta?: Record<string, unknown>;
}

export interface EmergencyTriggerResult {
  event: EmergencyEvent;
  /** True only when the backend has accepted the event and started dispatch. */
  dispatchStarted: boolean;
  contactsTargeted: number;
  /**
   * IMPORTANT: never rendered as "sent" until provider confirmation.
   * Demo mode returns deliveryPreview and never contacts real numbers.
   */
  demoMode: boolean;
  deliveryPreview?: { recipient: string; message: string }[];
}

// ---------------------------------------------------------------------------
// Bloodbank
// ---------------------------------------------------------------------------

export interface BloodSearchQuery {
  bloodGroup: BloodGroup;
  component?: BloodComponent;
  location?: GeoPoint;
  city?: string;
  postcode?: string;
  radiusKm?: number;
  page?: number;
  pageSize?: number;
}

export interface BloodSearchResultItem extends BloodInventoryItem {
  facilityName: string;
  facilityType: 'BLOOD_BANK' | 'HOSPITAL';
  facilityId: string;
  phone: string;
  address: string;
  location: GeoPoint;
  distanceMeters: number | null;
  verificationStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  isDemo: boolean;
}

export interface BloodSearchResponse {
  items: BloodSearchResultItem[];
  /** Inventory freshness window (minutes) applied to this search. */
  freshnessWindowMinutes: number;
  notice: string;
}

export interface CreateBloodRequestPayload {
  patientName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  hospitalId?: string;
  hospitalName?: string;
  contactName: string;
  contactPhone: string;
  urgency: 'NORMAL' | 'URGENT' | 'CRITICAL';
  location?: GeoPoint;
  notes?: string;
}

export interface UpdateBloodRequestStatusPayload {
  status: BloodRequestStatus;
  note?: string;
}

export interface RegisterDonorPayload {
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  location?: GeoPoint;
  city?: string;
  consentGiven: boolean;
  lastDonationDate?: string;
}

// ---------------------------------------------------------------------------
// Hospitals & beds
// ---------------------------------------------------------------------------

export interface HospitalSearchQuery {
  location?: GeoPoint;
  city?: string;
  postcode?: string;
  radiusKm?: number;
  category?: BedCategory;
  requireAvailable?: boolean;
  page?: number;
  pageSize?: number;
}

export interface HospitalSearchResultItem extends Hospital {
  availability: BedAvailabilitySummary[];
  totalAvailable: number;
  liveConnected: boolean;
}

export interface HospitalDetailResponse {
  hospital: Hospital;
  wards: { id: string; name: string; category: BedCategory }[];
  availability: BedAvailabilitySummary[];
  beds: HospitalBed[];
  integrationStatus: {
    his: string;
    cctv: string;
  };
  liveConnected: boolean;
  notice: string;
}

// ---------------------------------------------------------------------------
// MEDASTER AI
// ---------------------------------------------------------------------------

export interface CreateConversationPayload {
  title?: string;
}

export interface SendAiMessagePayload {
  conversationId?: string;
  content: string;
  attachments?: { kind: 'IMAGE' | 'DOCUMENT'; fileName: string; mimeType: string; dataBase64: string }[];
}

export interface SendAiMessageResponse {
  conversation: AiConversation;
  userMessage: AiMessage;
  assistantMessage: AiMessage;
}

export interface ExplainPrescriptionPayload {
  fileName: string;
  mimeType: string;
  dataBase64: string;
}

export interface ExplainMedicinePayload {
  query: string;
  imageBase64?: string;
  imageMimeType?: string;
}

// ---------------------------------------------------------------------------
// Digital Health Locker (documents)
// ---------------------------------------------------------------------------

export interface UploadDocumentRequest {
  kind: MedicalDocumentKind;
  fileName: string;
  mimeType: string;
  /** Base64-encoded file contents (max 10 MB). */
  dataBase64: string;
}

export interface LockerQuery {
  kind?: MedicalDocumentKind;
  /** Free-text filter over the file name. */
  search?: string;
}

// ---------------------------------------------------------------------------
// Admin & notifications
// ---------------------------------------------------------------------------

export interface AdminOverview {
  counts: {
    users: number;
    hospitals: number;
    bloodBanks: number;
    donors: number;
    emergencyEvents: number;
    bloodRequests: number;
    aiConversations: number;
  };
  integrations: PlatformStatus['integrations'];
  recentEmergencyEvents: EmergencyEvent[];
  recentBloodRequests: BloodRequest[];
}

export interface ListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface HospitalStaffMembership {
  id: string;
  hospitalId: string;
  userId: string;
  role: string;
}

export interface HospitalStaffMember extends HospitalStaffMembership {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  userRole: UserRole;
  createdAt: IsoDateTime;
}

export interface AddHospitalStaffRequest {
  identifier: string;
  role?: string;
}

export interface AdminBloodBankItem {
  id: string;
  name: string;
  city: string;
  state: string | null;
  phone: string;
  email: string | null;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  isDemo: boolean;
  inventoryItems: number;
  createdAt: IsoDateTime;
}

export interface AdminDonorItem {
  id: string;
  userId: string | null;
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  city: string | null;
  isAvailable: boolean;
  consentGiven: boolean;
  verificationStatus: VerificationStatus;
  lastDonationDate: IsoDateTime | null;
  createdAt: IsoDateTime;
}

export interface AdminBloodInventoryRow {
  id: string;
  bloodBankId: string;
  bloodBankName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsAvailable: number;
  reservedUnits: number;
  stockStatus: StockStatus;
  source: string;
  verificationStatus: VerificationStatus;
  expiresAt: IsoDateTime | null;
  lastUpdatedAt: IsoDateTime;
}

export interface AdminSmsLogItem {
  id: string;
  emergencyEventId: string;
  recipient: string;
  status: NotificationStatus;
  retryCount: number;
  providerName: string | null;
  providerMessageId: string | null;
  error: string | null;
  sentAt: IsoDateTime | null;
  deliveredAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  event: {
    id: string;
    userId: string;
    triggerType: EmergencyTriggerType;
    status: EmergencyEventStatus;
    isTest: boolean;
    detectedAt: IsoDateTime;
  };
}

export interface AdminAiLogItem {
  id: string;
  conversationId: string;
  role: AiMessageRole;
  kind: AiMessageKind;
  content: string;
  provider: string | null;
  model: string | null;
  tokenUsage: number | null;
  errorMessage: string | null;
  createdAt: IsoDateTime;
  conversation: {
    id: string;
    title: string;
    userId: string;
    user: { id: string; email: string | null; phone: string | null };
  };
}

export interface AdminAiLogsResponse extends Paginated<AdminAiLogItem> {
  counts: { assistant: number; errors: number; total: number };
}

export interface AdminBedMonitoringResponse {
  items: {
    id: string;
    name: string;
    city: string;
    state: string | null;
    bedIntegrationStatus: IntegrationStatus;
    hasLiveBedIntegration: boolean;
    lastSyncedAt: IsoDateTime | null;
    bedCount: number;
    availableBeds: number;
  }[];
  byState: { state: string; hospitals: number; beds: number; available: number }[];
  byCategory: { category: BedCategory; total: number; available: number }[];
  totals: { hospitals: number; beds: number };
}

export interface PlatformSettingEntry {
  key: string;
  value: string;
  updatedAt: IsoDateTime;
}

export interface AdminSystemConfig {
  settings: PlatformSettingEntry[];
  mode: PlatformMode;
}

export interface AdminHospitalItem {
  id: string;
  name: string;
  city: string;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  bedIntegrationStatus: IntegrationStatus;
  hasLiveBedIntegration: boolean;
  lastSyncedAt: IsoDateTime | null;
  bedCount: number;
  connectedIntegrations: number;
}

/** Resources accepted by the admin CSV export endpoint. */
export type AdminExportResource =
  | 'users'
  | 'hospitals'
  | 'bloodbanks'
  | 'donors'
  | 'blood-requests'
  | 'emergency-events';

/** Result of an admin verification (approve/reject) action. */
export interface VerificationUpdateResponse {
  id: string;
  verificationStatus: VerificationStatus;
  isActive?: boolean;
  isAvailable?: boolean;
}

// ---------------------------------------------------------------------------
// Doctor Near You
// ---------------------------------------------------------------------------

export interface DoctorSearchQuery {
  lat?: number;
  lng?: number;
  city?: string;
  speciality?: string;
  query?: string;
  radiusKm?: number;
  requireAccepting?: boolean;
  page?: number;
  pageSize?: number;
}

export interface DoctorSearchResponse {
  items: DoctorSearchResultItem[];
  radiusKm: number;
  /** The location provider used for the directory portion (osm/geoapify/none). */
  provider: string;
  notice: string;
}

export interface DoctorDetailResponse {
  doctor: DoctorSearchResultItem;
  availability: DoctorAvailabilitySlot[];
  notice: string;
}

export interface DoctorQualificationInput {
  degree: string;
  institution?: string;
  year?: number;
}

export interface UpsertDoctorRequest {
  fullName: string;
  registrationNumber?: string;
  registrationCouncil?: string;
  registrationSource?: string;
  registrationSourceUrl?: string;
  qualifications?: DoctorQualificationInput[];
  specialities?: string[];
  yearsExperience?: number;
  languages?: string[];
  bio?: string;
  clinicName?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  postcode?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  consultationFee?: number;
  isAcceptingAppointments?: boolean;
}

export interface UpsertDoctorAvailabilityRequest {
  slots: {
    id?: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotMinutes?: number;
    mode?: AppointmentMode;
    capacity?: number;
    source?: string;
  }[];
}

export interface CreateAppointmentRequest {
  doctorId: string;
  scheduledAt: string;
  mode?: AppointmentMode;
  reason?: string;
}

export interface UpdateAppointmentStatusRequest {
  status: 'CANCELLED' | 'CHECKED_IN' | 'COMPLETED' | 'NO_SHOW';
  reason?: string;
}

export interface AppointmentActionResponse {
  appointment: Appointment;
  /**
   * True only when a real schedule source (doctor/HIS/partner) accepted the
   * booking. In demo mode this is false and the appointment stays REQUESTED.
   */
  confirmedByProvider: boolean;
  notice: string;
}

// ---------------------------------------------------------------------------
// Smart Diagnostic Finder
// ---------------------------------------------------------------------------

export interface DiagnosticSearchQuery {
  lat?: number;
  lng?: number;
  city?: string;
  test?: string;
  category?: string;
  radiusKm?: number;
  homeCollection?: boolean;
  sort?: 'price' | 'distance';
  page?: number;
  pageSize?: number;
}

export interface DiagnosticSearchResponse {
  labs: DiagnosticLabSearchItem[];
  /** Per-lab price options for the searched test (only when `test` is given). */
  prices: DiagnosticPriceOption[];
  notice: string;
}

export interface DiagnosticTestSearchResponse {
  tests: DiagnosticTest[];
  notice: string;
}

export interface UpsertLabRequest {
  name: string;
  addressLine?: string;
  city?: string;
  state?: string;
  postcode?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  email?: string;
  homeCollectionAvailable?: boolean;
  homeCollectionFee?: number;
  accreditations?: string[];
}

export interface UpsertDiagnosticTestRequest {
  labId?: string;
  name: string;
  slug?: string;
  category?: string;
  description?: string;
  sampleType?: string;
  fastingRequired?: boolean;
  reportTatHours?: number;
}

export interface UpsertTestPriceRequest {
  labId: string;
  testId: string;
  amount: number;
  currency?: string;
  source?: string;
  sourceUrl?: string;
}

export interface CreateDiagnosticBookingRequest {
  labId: string;
  testIds: string[];
  scheduledAt: string;
  collectionMode?: CollectionMode;
  addressLine?: string;
  location?: GeoPoint;
  notes?: string;
}

export interface UpdateDiagnosticBookingStatusRequest {
  status: 'CANCELLED' | 'SAMPLE_COLLECTED' | 'REPORT_READY';
  reason?: string;
}

export interface DiagnosticBookingActionResponse {
  booking: DiagnosticBooking;
  confirmedByProvider: boolean;
  notice: string;
}

// ---------------------------------------------------------------------------
// Family health mode, reminders, timeline & emergency health ID
// ---------------------------------------------------------------------------

export interface CreateFamilyMemberRequest {
  fullName: string;
  relation: FamilyRelation;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: BloodGroup;
  allergies?: string[];
  conditions?: string[];
  emergencyContactPhone?: string;
  avatarUrl?: string;
}

export interface FamilyOverviewResponse {
  members: {
    member: FamilyMember;
    reminders: MedicineReminder[];
    recentEvents: HealthTimelineEvent[];
  }[];
  consents: ConsentRecord[];
  notice: string;
}

export interface UpsertReminderRequest {
  medicineName: string;
  dosage?: string;
  instructions?: string;
  frequency?: ReminderFrequency;
  times?: string[];
  daysOfWeek?: number[];
  startDate: string;
  endDate?: string;
  familyMemberId?: string;
  isActive?: boolean;
}

export interface LogTimelineEventRequest {
  kind: TimelineEventKind;
  title: string;
  summary?: string;
  occurredAt?: string;
  familyMemberId?: string;
  data?: Record<string, unknown>;
}

export interface TimelineQuery {
  familyMemberId?: string;
  kind?: TimelineEventKind;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface EmergencyHealthIdInput {
  bloodGroup?: BloodGroup;
  allergies?: string[];
  conditions?: string[];
  medications?: string[];
  organDonor?: boolean;
  contacts?: { name: string; phone: string; relationship?: string }[];
  isActive?: boolean;
  accessPin?: string;
  expiresAt?: string;
}

export interface ConsentUpdateRequest {
  scope: ConsentScope;
  granted: boolean;
  version?: string;
}

export interface ResolveEmergencyHealthIdResponse {
  record: PublicEmergencyHealthId | null;
  /** False when no emergency health ID exists for the token (never faked). */
  found: boolean;
  /** Machine-readable reason when a record could not be returned. */
  reason?: 'NOT_FOUND' | 'INACTIVE' | 'EXPIRED' | 'PIN_REQUIRED' | 'PIN_INCORRECT';
}

export type {
  AiConversation,
  AiMessage,
  AppNotification,
  Appointment,
  AuditLogEntry,
  BedAvailabilitySummary,
  BloodBank,
  BloodDonor,
  BloodInventoryItem,
  BloodRequest,
  ConsentRecord,
  DiagnosticBooking,
  DiagnosticLab,
  DiagnosticLabSearchItem,
  DiagnosticPriceOption,
  DiagnosticReport,
  DiagnosticTest,
  Doctor,
  DoctorAvailabilitySlot,
  DoctorSearchResultItem,
  EmergencyEvent,
  EmergencyHealthId,
  EmergencyProfile,
  FamilyMember,
  GeoPoint,
  HealthTimelineEvent,
  Hospital,
  HospitalBed,
  MedicalDocument,
  MedicineInfo,
  MedicineReminder,
  PlatformStatus,
  PrescriptionExtraction,
  ProviderTestPrice,
  PublicEmergencyHealthId,
  User,
  UserProfile,
};
