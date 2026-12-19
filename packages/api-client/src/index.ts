import type {
  AddHospitalStaffRequest,
  AdminAiLogsResponse,
  Appointment,
  AppointmentActionResponse,
  ConsentRecord,
  ConsentUpdateRequest,
  CreateAppointmentRequest,
  CreateDiagnosticBookingRequest,
  CreateFamilyMemberRequest,
  DiagnosticBooking,
  DiagnosticBookingActionResponse,
  DiagnosticLab,
  DiagnosticReport,
  DiagnosticSearchQuery,
  DiagnosticSearchResponse,
  DiagnosticTest,
  DoctorAvailabilitySlot,
  DoctorDetailResponse,
  DoctorSearchQuery,
  DoctorSearchResponse,
  DoctorSearchResultItem,
  EmergencyHealthId,
  EmergencyHealthIdInput,
  FamilyMember,
  FamilyOverviewResponse,
  HealthTimelineEvent,
  LogTimelineEventRequest,
  MedicineReminder,
  ProviderTestPrice,
  ResolveEmergencyHealthIdResponse,
  TimelineQuery,
  UpdateAppointmentStatusRequest,
  UpdateDiagnosticBookingStatusRequest,
  UpsertDiagnosticTestRequest,
  UpsertDoctorAvailabilityRequest,
  UpsertDoctorRequest,
  UpsertLabRequest,
  UpsertReminderRequest,
  UpsertTestPriceRequest,
  AdminBedMonitoringResponse,
  AdminBloodBankItem,
  AdminBloodInventoryRow,
  AdminDonorItem,
  AdminExportResource,
  AdminHospitalItem,
  AdminOverview,
  AdminSmsLogItem,
  AdminSystemConfig,
  AiConversation,
  AiMessage,
  ApiResponse,
  AppNotification,
  AuthResponse,
  BloodBank,
  BloodDonor,
  BloodRequest,
  BloodSearchQuery,
  BloodSearchResponse,
  CreateBloodRequestPayload,
  CreateConversationPayload,
  EmergencyEvent,
  EmergencyProfile,
  EmergencyTriggerResult,
  ExplainMedicinePayload,
  ExplainPrescriptionPayload,
  HospitalDetailResponse,
  HospitalSearchQuery,
  HospitalSearchResultItem,
  HospitalStaffMember,
  HospitalStaffMembership,
  LoginRequest,
  LockerQuery,
  MedicalDocument,
  MedicineInfo,
  NearbyFacilityResponse,
  OtpDeliveryResponse,
  OtpRequestRequest,
  OtpVerifyRequest,
  Paginated,
  PasswordResetConfirmRequest,
  PasswordResetRequestRequest,
  PlatformSettingEntry,
  PlatformStatus,
  PrescriptionExtraction,
  RegisterDonorPayload,
  RegisterRequest,
  SaveEmergencyProfileRequest,
  SendAiMessagePayload,
  SendAiMessageResponse,
  TriggerEmergencyRequest,
  UpdateBloodRequestStatusPayload,
  UpdateProfileRequest,
  UploadDocumentRequest,
  User,
  UserProfile,
  VerificationUpdateResponse,
} from '@medaster/shared-types';

export class MedasterApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'MedasterApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface MedasterClientOptions {
  baseUrl: string;
  /** Returns the current access token (sync) — clients manage persistence. */
  getToken?: () => string | null | undefined;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
  /**
   * True while an isolated sandbox session is active. When set, live streams
   * are disabled so no connection is attempted against a real backend.
   */
  isSandbox?: () => boolean;
}

type QueryValue = string | number | boolean | undefined | null;

function buildQuery(params: Record<string, QueryValue | object | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'object') {
      // Flatten geo points {lat,lng} into lat/lng params.
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v !== undefined && v !== null) search.set(k, String(v));
      }
      continue;
    }
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Provider-independent, framework-agnostic typed client for the MEDASTER API.
 * Works in the browser, Node and React Native (fetch is injected).
 */
export class MedasterClient {
  private readonly baseUrl: string;
  private readonly options: MedasterClientOptions;

  constructor(options: MedasterClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.options = options;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const doFetch = this.options.fetchImpl ?? fetch;
    const token = this.options.getToken?.();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    let res: Response;
    try {
      res = await doFetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (networkError) {
      throw new MedasterApiError(
        'NETWORK_ERROR',
        'Unable to reach the MEDASTER service. Check your connection.',
        0,
        networkError,
      );
    }

    let payload: ApiResponse<T> | null = null;
    const text = await res.text();
    if (text) {
      try {
        payload = JSON.parse(text) as ApiResponse<T>;
      } catch {
        payload = null;
      }
    }

    if (res.status === 401) {
      this.options.onUnauthorized?.();
    }

    if (!res.ok || (payload && payload.ok === false)) {
      const error =
        payload && payload.ok === false
          ? payload.error
          : { code: 'HTTP_ERROR', message: res.statusText || 'Request failed' };
      throw new MedasterApiError(error.code, error.message, res.status, (error as { details?: unknown }).details);
    }

    if (payload && payload.ok === true) return payload.data;
    return payload as unknown as T;
  }

  private get<T>(path: string) {
    return this.request<T>('GET', path);
  }
  private post<T>(path: string, body?: unknown) {
    return this.request<T>('POST', path, body);
  }
  private patch<T>(path: string, body?: unknown) {
    return this.request<T>('PATCH', path, body);
  }
  private put<T>(path: string, body?: unknown) {
    return this.request<T>('PUT', path, body);
  }
  private del<T>(path: string) {
    return this.request<T>('DELETE', path);
  }

  // ----- platform -----
  status() {
    return this.get<PlatformStatus>('/api/v1/platform/status');
  }

  // ----- auth -----
  register(body: RegisterRequest) {
    return this.post<AuthResponse>('/api/v1/auth/register', body);
  }
  login(body: LoginRequest) {
    return this.post<AuthResponse>('/api/v1/auth/login', body);
  }
  /**
   * One-click Hackathon Demo Login. Only available when the API runs in demo
   * mode; returns an isolated demo-patient session. Never a production bypass.
   */
  demoLogin() {
    return this.post<AuthResponse>('/api/v1/auth/demo');
  }
  requestOtp(body: OtpRequestRequest) {
    return this.post<{
      sent: boolean;
      simulated: boolean;
      deliveryStatus: 'SENT' | 'SIMULATED' | 'FAILED';
      channel: string;
      devCode?: string;
    }>('/api/v1/auth/otp/request', body);
  }
  verifyOtp(body: OtpVerifyRequest) {
    return this.post<AuthResponse>('/api/v1/auth/otp/verify', body);
  }
  requestPasswordReset(body: PasswordResetRequestRequest) {
    return this.post<OtpDeliveryResponse>('/api/v1/auth/password/reset/request', body);
  }
  confirmPasswordReset(body: PasswordResetConfirmRequest) {
    return this.post<{ ok: boolean }>('/api/v1/auth/password/reset/confirm', body);
  }
  me() {
    return this.get<{ user: User; profile: UserProfile | null }>('/api/v1/auth/me');
  }
  logout() {
    return this.post<{ ok: boolean }>('/api/v1/auth/logout');
  }
  updateProfile(body: UpdateProfileRequest) {
    return this.patch<UserProfile>('/api/v1/users/me/profile', body);
  }

  // ----- emergency -----
  getEmergencyProfile() {
    return this.get<EmergencyProfile | null>('/api/v1/emergency/profile');
  }
  saveEmergencyProfile(body: SaveEmergencyProfileRequest) {
    return this.put<EmergencyProfile>('/api/v1/emergency/profile', body);
  }
  setEmergencyEnabled(enabled: boolean) {
    return this.patch<EmergencyProfile>('/api/v1/emergency/profile/enabled', { featureEnabled: enabled });
  }
  triggerEmergency(body: TriggerEmergencyRequest) {
    return this.post<EmergencyTriggerResult>('/api/v1/emergency/trigger', body);
  }
  cancelEmergency(eventId: string, reason?: string) {
    return this.post<EmergencyEvent>(`/api/v1/emergency/events/${eventId}/cancel`, { reason });
  }
  listEmergencyEvents() {
    return this.get<EmergencyEvent[]>('/api/v1/emergency/events');
  }

  // ----- bloodbank -----
  searchBlood(query: BloodSearchQuery) {
    return this.get<BloodSearchResponse>(`/api/v1/bloodbank/search${buildQuery(query as never)}`);
  }
  listBloodBanks(params: { location?: { lat: number; lng: number }; city?: string } = {}) {
    return this.get<BloodBank[]>(`/api/v1/bloodbank/banks${buildQuery(params)}`);
  }
  /** Real map-data directory of hospitals/clinics near a point (no live stock). */
  nearbyHospitals(params: { lat: number; lng: number; radiusKm?: number; limit?: number }) {
    return this.get<NearbyFacilityResponse>(
      `/api/v1/bloodbank/nearby-hospitals${buildQuery(params)}`,
    );
  }
  createBloodRequest(body: CreateBloodRequestPayload) {
    return this.post<BloodRequest>('/api/v1/bloodbank/requests', body);
  }
  listMyBloodRequests() {
    return this.get<BloodRequest[]>('/api/v1/bloodbank/requests/mine');
  }
  updateBloodRequestStatus(id: string, body: UpdateBloodRequestStatusPayload) {
    return this.patch<BloodRequest>(`/api/v1/bloodbank/requests/${id}/status`, body);
  }
  registerDonor(body: RegisterDonorPayload) {
    return this.post<BloodDonor>('/api/v1/bloodbank/donors', body);
  }
  listDonors(params: { bloodGroup?: string; location?: { lat: number; lng: number }; radiusKm?: number } = {}) {
    return this.get<BloodDonor[]>(`/api/v1/bloodbank/donors${buildQuery(params)}`);
  }

  // ----- locations -----
  searchLocations(params: { text: string; lat?: number; lng?: number; limit?: number }) {
    return this.get<
      { id: string; name: string; address: string; lat: number; lng: number }[]
    >(`/api/v1/locations/search${buildQuery(params)}`);
  }
  reverseGeocode(params: { lat: number; lng: number }) {
    return this.get<{ formatted: string; city?: string; state?: string; postcode?: string }>(
      `/api/v1/locations/reverse${buildQuery(params)}`,
    );
  }
  nearbyPlaces(params: { lat: number; lng: number; categories?: string; radiusKm?: number }) {
    return this.get<
      { id: string; name: string; address: string; lat: number; lng: number; distanceMeters: number | null }[]
    >(`/api/v1/locations/nearby${buildQuery(params)}`);
  }

  // ----- hospitals & beds -----
  searchHospitals(query: HospitalSearchQuery) {
    return this.get<Paginated<HospitalSearchResultItem>>(
      `/api/v1/hospitals/search${buildQuery(query as never)}`,
    );
  }
  getHospital(id: string) {
    return this.get<HospitalDetailResponse>(`/api/v1/hospitals/${id}`);
  }
  getHospitalBeds(id: string) {
    return this.get<HospitalDetailResponse['beds']>(`/api/v1/hospitals/${id}/beds`);
  }
  listHospitalStaff(hospitalId: string) {
    return this.get<HospitalStaffMember[]>(`/api/v1/hospitals/${hospitalId}/staff`);
  }
  addHospitalStaff(hospitalId: string, body: AddHospitalStaffRequest) {
    return this.post<HospitalStaffMembership>(`/api/v1/hospitals/${hospitalId}/staff`, body);
  }
  removeHospitalStaff(hospitalId: string, staffId: string) {
    return this.del<{ ok: boolean }>(`/api/v1/hospitals/${hospitalId}/staff/${staffId}`);
  }

  // ----- MEDASTER AI -----
  listConversations() {
    return this.get<AiConversation[]>('/api/v1/ai/conversations');
  }
  createConversation(body: CreateConversationPayload = {}) {
    return this.post<AiConversation>('/api/v1/ai/conversations', body);
  }
  listMessages(conversationId: string) {
    return this.get<AiMessage[]>(`/api/v1/ai/conversations/${conversationId}/messages`);
  }
  sendMessage(body: SendAiMessagePayload) {
    return this.post<SendAiMessageResponse>('/api/v1/ai/messages', body);
  }
  explainPrescription(body: ExplainPrescriptionPayload) {
    return this.post<PrescriptionExtraction>('/api/v1/ai/prescription/explain', body);
  }
  explainMedicine(body: ExplainMedicinePayload) {
    return this.post<MedicineInfo>('/api/v1/ai/medicine/explain', body);
  }

  // ----- notifications -----
  listNotifications() {
    return this.get<(AppNotification & { isRead: boolean })[]>('/api/v1/notifications');
  }
  markNotificationRead(id: string) {
    return this.patch<AppNotification>(`/api/v1/notifications/${id}/read`, {});
  }

  // ----- admin -----
  adminOverview() {
    return this.get<AdminOverview>('/api/v1/admin/overview');
  }
  adminUsers(params: { page?: number; pageSize?: number; search?: string } = {}) {
    return this.get<Paginated<User>>(`/api/v1/admin/users${buildQuery(params)}`);
  }
  adminAuditLogs(params: { page?: number; pageSize?: number } = {}) {
    return this.get<Paginated<import('@medaster/shared-types').AuditLogEntry>>(
      `/api/v1/admin/audit-logs${buildQuery(params)}`,
    );
  }
  adminBloodBanks(params: { page?: number; pageSize?: number; search?: string } = {}) {
    return this.get<Paginated<AdminBloodBankItem>>(`/api/v1/admin/bloodbanks${buildQuery(params)}`);
  }
  adminDonors(params: { page?: number; pageSize?: number; search?: string } = {}) {
    return this.get<Paginated<AdminDonorItem>>(`/api/v1/admin/donors${buildQuery(params)}`);
  }
  adminBloodInventory(params: { page?: number; pageSize?: number; search?: string; bloodGroup?: string } = {}) {
    return this.get<Paginated<AdminBloodInventoryRow>>(
      `/api/v1/admin/blood-inventory${buildQuery(params)}`,
    );
  }
  adminSmsLogs(params: { page?: number; pageSize?: number; search?: string } = {}) {
    return this.get<Paginated<AdminSmsLogItem>>(`/api/v1/admin/sms-logs${buildQuery(params)}`);
  }
  adminAiLogs(params: { page?: number; pageSize?: number } = {}) {
    return this.get<AdminAiLogsResponse>(`/api/v1/admin/ai-logs${buildQuery(params)}`);
  }
  adminBedMonitoring() {
    return this.get<AdminBedMonitoringResponse>('/api/v1/admin/bed-monitoring');
  }
  adminSystemConfig() {
    return this.get<AdminSystemConfig>('/api/v1/admin/system-config');
  }
  updateSystemConfig(body: { key: string; value: string }) {
    return this.put<PlatformSettingEntry>('/api/v1/admin/system-config', body);
  }
  adminHospitals(params: { page?: number; pageSize?: number } = {}) {
    return this.get<Paginated<AdminHospitalItem>>(`/api/v1/admin/hospitals${buildQuery(params)}`);
  }
  adminEmergencyEvents(params: { page?: number; pageSize?: number } = {}) {
    return this.get<Paginated<EmergencyEvent>>(`/api/v1/admin/emergency-events${buildQuery(params)}`);
  }
  adminBloodRequests(params: { page?: number; pageSize?: number } = {}) {
    return this.get<Paginated<BloodRequest>>(`/api/v1/admin/blood-requests${buildQuery(params)}`);
  }
  verifyHospital(id: string, status: 'VERIFIED' | 'REJECTED') {
    return this.patch<VerificationUpdateResponse>(`/api/v1/admin/hospitals/${id}/verification`, { status });
  }
  verifyBloodBank(id: string, status: 'VERIFIED' | 'REJECTED') {
    return this.patch<VerificationUpdateResponse>(`/api/v1/admin/bloodbanks/${id}/verification`, { status });
  }
  verifyDonor(id: string, status: 'VERIFIED' | 'REJECTED') {
    return this.patch<VerificationUpdateResponse>(`/api/v1/admin/donors/${id}/verification`, { status });
  }
  /**
   * Download an admin export as CSV text. Handled outside the JSON envelope so
   * the browser can save the raw file.
   */
  async adminExportCsv(resource: AdminExportResource): Promise<string> {
    const doFetch = this.options.fetchImpl ?? fetch;
    const token = this.options.getToken?.();
    const headers: Record<string, string> = { Accept: 'text/csv' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await doFetch(
      `${this.baseUrl}/api/v1/admin/export?resource=${encodeURIComponent(resource)}`,
      { headers },
    );
    if (res.status === 401) this.options.onUnauthorized?.();
    if (!res.ok) {
      throw new MedasterApiError('EXPORT_FAILED', 'Unable to export this resource.', res.status);
    }
    return res.text();
  }

  // ----- doctors & appointments (Doctor Near You) -----
  searchDoctors(query: DoctorSearchQuery) {
    return this.get<DoctorSearchResponse>(`/api/v1/doctors/search${buildQuery(query as never)}`);
  }
  getMyDoctorProfile() {
    return this.get<DoctorSearchResultItem>('/api/v1/doctors/me');
  }
  upsertMyDoctorProfile(body: UpsertDoctorRequest) {
    return this.put<DoctorSearchResultItem>('/api/v1/doctors/me', body);
  }
  setDoctorAvailability(doctorId: string, body: UpsertDoctorAvailabilityRequest) {
    return this.put<DoctorAvailabilitySlot[]>(`/api/v1/doctors/${doctorId}/availability`, body);
  }
  getDoctor(id: string) {
    return this.get<DoctorDetailResponse>(`/api/v1/doctors/${id}`);
  }
  createAppointment(body: CreateAppointmentRequest) {
    return this.post<AppointmentActionResponse>('/api/v1/appointments', body);
  }
  listAppointments() {
    return this.get<Appointment[]>('/api/v1/appointments');
  }
  listIncomingAppointments() {
    return this.get<Appointment[]>('/api/v1/appointments/incoming');
  }
  updateAppointmentStatus(id: string, body: UpdateAppointmentStatusRequest) {
    return this.patch<Appointment>(`/api/v1/appointments/${id}/status`, body);
  }
  confirmAppointment(id: string) {
    return this.post<AppointmentActionResponse>(`/api/v1/appointments/${id}/confirm`);
  }

  // ----- diagnostics (Smart Diagnostic Finder) -----
  searchDiagnostics(query: DiagnosticSearchQuery) {
    return this.get<DiagnosticSearchResponse>(`/api/v1/diagnostics/search${buildQuery(query as never)}`);
  }
  listDiagnosticTests(params: { page?: number; pageSize?: number; search?: string } = {}) {
    return this.get<DiagnosticTest[]>(`/api/v1/diagnostics/tests${buildQuery(params)}`);
  }
  getDiagnosticLab(id: string) {
    return this.get<{
      lab: DiagnosticLab;
      tests: (DiagnosticTest & { price: ProviderTestPrice })[];
      notice: string;
    }>(`/api/v1/diagnostics/labs/${id}`);
  }
  createDiagnosticLab(body: UpsertLabRequest) {
    return this.post<DiagnosticLab>('/api/v1/diagnostics/labs', body);
  }
  updateDiagnosticLab(id: string, body: UpsertLabRequest) {
    return this.put<DiagnosticLab>(`/api/v1/diagnostics/labs/${id}`, body);
  }
  createDiagnosticTest(body: UpsertDiagnosticTestRequest) {
    return this.post<DiagnosticTest>('/api/v1/diagnostics/tests', body);
  }
  upsertTestPrice(body: UpsertTestPriceRequest) {
    return this.put<ProviderTestPrice>('/api/v1/diagnostics/prices', body);
  }
  createDiagnosticBooking(body: CreateDiagnosticBookingRequest) {
    return this.post<DiagnosticBookingActionResponse>('/api/v1/diagnostics/bookings', body);
  }
  listDiagnosticBookings() {
    return this.get<DiagnosticBooking[]>('/api/v1/diagnostics/bookings');
  }
  listIncomingDiagnosticBookings() {
    return this.get<DiagnosticBooking[]>('/api/v1/diagnostics/bookings/incoming');
  }
  updateDiagnosticBookingStatus(id: string, body: UpdateDiagnosticBookingStatusRequest) {
    return this.patch<DiagnosticBooking>(`/api/v1/diagnostics/bookings/${id}/status`, body);
  }
  submitDiagnosticReport(
    id: string,
    body: { fileDocumentId?: string; summary?: Record<string, unknown>; source?: string },
  ) {
    return this.post<DiagnosticReport>(`/api/v1/diagnostics/bookings/${id}/report`, body);
  }
  getDiagnosticReport(id: string) {
    return this.get<DiagnosticReport>(`/api/v1/diagnostics/bookings/${id}/report`);
  }

  // ----- family health mode -----
  getFamily() {
    return this.get<FamilyOverviewResponse>('/api/v1/family');
  }
  createFamilyMember(body: CreateFamilyMemberRequest) {
    return this.post<FamilyMember>('/api/v1/family/members', body);
  }
  updateFamilyMember(id: string, body: CreateFamilyMemberRequest) {
    return this.put<FamilyMember>(`/api/v1/family/members/${id}`, body);
  }
  deleteFamilyMember(id: string) {
    return this.del<{ ok: boolean }>(`/api/v1/family/members/${id}`);
  }
  listReminders() {
    return this.get<MedicineReminder[]>('/api/v1/family/reminders');
  }
  createReminder(body: UpsertReminderRequest) {
    return this.post<MedicineReminder>('/api/v1/family/reminders', body);
  }
  updateReminder(id: string, body: UpsertReminderRequest) {
    return this.put<MedicineReminder>(`/api/v1/family/reminders/${id}`, body);
  }
  deleteReminder(id: string) {
    return this.del<{ ok: boolean }>(`/api/v1/family/reminders/${id}`);
  }
  listTimeline(query: TimelineQuery = {}) {
    return this.get<HealthTimelineEvent[]>(`/api/v1/family/timeline${buildQuery(query as never)}`);
  }
  logTimelineEvent(body: LogTimelineEventRequest) {
    return this.post<HealthTimelineEvent>('/api/v1/family/timeline', body);
  }
  listConsents() {
    return this.get<ConsentRecord[]>('/api/v1/family/consents');
  }
  updateConsent(body: ConsentUpdateRequest) {
    return this.put<ConsentRecord>('/api/v1/family/consents', body);
  }

  // ----- emergency health ID -----
  getMyHealthId() {
    return this.get<null | { healthId: EmergencyHealthId; displayName: string | null; notice: string }>(
      '/api/v1/health-id/me',
    );
  }
  upsertMyHealthId(body: EmergencyHealthIdInput) {
    return this.put<EmergencyHealthId>('/api/v1/health-id/me', body);
  }
  /** Public resolver — used by the emergency QR landing page. */
  resolveHealthId(token: string, pin?: string) {
    return this.get<ResolveEmergencyHealthIdResponse>(
      `/api/v1/health-id/resolve/${encodeURIComponent(token)}${pin ? `?pin=${encodeURIComponent(pin)}` : ''}`,
    );
  }

  // ----- Digital Health Locker (documents) -----
  listDocuments(query: LockerQuery = {}) {
    return this.get<MedicalDocument[]>(`/api/v1/documents${buildQuery(query as never)}`);
  }
  uploadDocument(body: UploadDocumentRequest) {
    return this.post<MedicalDocument>('/api/v1/documents', body);
  }
  deleteDocument(id: string) {
    return this.del<{ deleted: boolean }>(`/api/v1/documents/${encodeURIComponent(id)}`);
  }

  // ----- SSE live updates -----
  /** Subscribe to live bed/emergency updates. Returns an unsubscribe fn. */
  subscribeStream(
    onMessage: (event: { type: string; payload: unknown }) => void,
    onError?: (err: unknown) => void,
  ): () => void {
    // Sandbox sessions never open a real stream connection.
    if (this.options.isSandbox?.()) return () => {};
    const url = `${this.baseUrl}/api/v1/stream`;
    const EventSourceImpl: typeof EventSource | undefined = (globalThis as { EventSource?: typeof EventSource })
      .EventSource;
    if (!EventSourceImpl) {
      onError?.(new Error('EventSource is not available in this environment'));
      return () => {};
    }
    const source = new EventSourceImpl(url);
    source.onmessage = (e) => {
      try {
        onMessage(JSON.parse(e.data));
      } catch (err) {
        onError?.(err);
      }
    };
    source.onerror = (e) => onError?.(e);
    return () => source.close();
  }
}

export function createMedasterClient(options: MedasterClientOptions) {
  return new MedasterClient(options);
}
