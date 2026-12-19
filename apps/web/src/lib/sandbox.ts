/**
 * MEDASTER — Isolated sandbox demonstration layer.
 *
 * WHY THIS EXISTS
 * ---------------
 * The Hackathon Demo Login must work reliably on the deployed site even when
 * the backend API is not reachable (see specs §01 / §02). This module provides
 * a *fully client-side* demonstration session:
 *
 *   - It NEVER talks to the API, a database, or any real patient record.
 *   - It NEVER sends real alerts, SMS, bookings or payments.
 *   - Every response is clearly labelled sample data.
 *
 * When a real API origin is configured and reachable, the real demo session is
 * used instead (see `useAuth().demoLogin`). This sandbox is only the fallback,
 * and the UI always tells the user which mode they are in.
 */
import type {
  AiConversation,
  AiMessage,
  AppNotification,
  Appointment,
  AuthResponse,
  BedAvailabilitySummary,
  BloodRequest,
  BloodSearchResponse,
  ConsentRecord,
  DiagnosticBooking,
  DiagnosticLab,
  DiagnosticLabSearchItem,
  DiagnosticPriceOption,
  DiagnosticTest,
  DoctorAvailabilitySlot,
  DoctorSearchResultItem,
  EmergencyEvent,
  EmergencyHealthId,
  EmergencyProfile,
  EmergencyTriggerResult,
  FamilyMember,
  FamilyOverviewResponse,
  HealthTimelineEvent,
  HospitalDetailResponse,
  HospitalSearchResultItem,
  MedicineInfo,
  MedicineReminder,
  NearbyFacilityResponse,
  PlatformStatus,
  PrescriptionExtraction,
  Provenance,
  User,
  UserProfile,
} from '@medaster/shared-types';

const SANDBOX_KEY = 'medaster.sandbox';
/** Sandbox sessions expire, mirroring the short-lived demo session contract. */
const SANDBOX_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface SandboxSession {
  token: string;
  expiresAt: number;
  user: User;
  profile: UserProfile;
}

const now = () => new Date().toISOString();
const iso = (minsFromNow: number) => new Date(Date.now() + minsFromNow * 60_000).toISOString();

export const SANDBOX_USER: User = {
  id: 'sandbox-user',
  email: 'demo@medaster.demo',
  phone: null,
  role: 'PATIENT',
  isActive: true,
  isPhoneVerified: false,
  isEmailVerified: true,
  createdAt: iso(-4320),
  updatedAt: now(),
};

export const SANDBOX_PROFILE: UserProfile = {
  id: 'sandbox-profile',
  userId: 'sandbox-user',
  fullName: 'Demo Patient',
  dateOfBirth: '1992-04-18T00:00:00.000Z',
  gender: 'UNDISCLOSED',
  avatarUrl: null,
  address: {
    formatted: 'Sample address — Bengaluru, Karnataka, India',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postcode: '560001',
  },
  location: { lat: 12.9716, lng: 77.5946 },
  preferredLanguage: 'en',
  createdAt: iso(-4320),
  updatedAt: now(),
};

/** A fixed reference point used for all distance-based sample results. */
const ORIGIN = { lat: 12.9716, lng: 77.5946 };

const provenance = (isDemo = true): Provenance => ({
  source: 'MEDASTER sandbox sample',
  sourceUrl: null,
  verificationStatus: 'UNVERIFIED',
  lastUpdatedAt: now(),
  freshness: 'UNKNOWN',
  isDemo,
});

// ---------------------------------------------------------------------------
// Session persistence
// ---------------------------------------------------------------------------

export function getSandboxSession(): SandboxSession | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(SANDBOX_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SandboxSession;
    if (!parsed?.expiresAt || parsed.expiresAt < Date.now()) {
      window.localStorage.removeItem(SANDBOX_KEY);
      return null;
    }
    return parsed;
  } catch {
    window.localStorage.removeItem(SANDBOX_KEY);
    return null;
  }
}

export function isSandboxActive(): boolean {
  return getSandboxSession() !== null;
}

export function startSandbox(): AuthResponse {
  const session: SandboxSession = {
    token: `sandbox.${Math.random().toString(36).slice(2)}`,
    expiresAt: Date.now() + SANDBOX_TTL_MS,
    user: { ...SANDBOX_USER, updatedAt: now() },
    profile: { ...SANDBOX_PROFILE, updatedAt: now() },
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SANDBOX_KEY, JSON.stringify(session));
  }
  return {
    accessToken: session.token,
    expiresAt: new Date(session.expiresAt).toISOString(),
    user: session.user,
    profile: session.profile,
  };
}

export function endSandbox(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SANDBOX_KEY);
}

// ---------------------------------------------------------------------------
// Fixtures — clearly synthetic, clearly labelled "sample data"
// ---------------------------------------------------------------------------

const SANDBOX_NOTICE = 'Sandbox demonstration — sample data, not a live record.';

const hospitals: HospitalSearchResultItem[] = [
  {
    id: 'sb-hospital-1',
    name: 'Sample City General Hospital',
    registrationNumber: null,
    phone: '+910000000001',
    emergencyPhone: '+910000000011',
    email: null,
    address: { formatted: 'MG Road, Bengaluru, Karnataka', city: 'Bengaluru', state: 'Karnataka' },
    location: { lat: 12.975, lng: 77.6 },
    verificationStatus: 'UNVERIFIED',
    isDemo: true,
    hasLiveBedIntegration: false,
    bedIntegrationStatus: 'NOT_CONNECTED',
    lastSyncedAt: null,
    distanceMeters: 3200,
    createdAt: iso(-4320),
    updatedAt: now(),
    availability: [],
    totalAvailable: 0,
    liveConnected: false,
  },
  {
    id: 'sb-hospital-2',
    name: 'Sample Metro Care Clinic',
    registrationNumber: null,
    phone: '+910000000002',
    emergencyPhone: null,
    email: null,
    address: { formatted: 'Indiranagar, Bengaluru, Karnataka', city: 'Bengaluru', state: 'Karnataka' },
    location: { lat: 12.978, lng: 77.64 },
    verificationStatus: 'UNVERIFIED',
    isDemo: true,
    hasLiveBedIntegration: false,
    bedIntegrationStatus: 'NOT_CONNECTED',
    lastSyncedAt: null,
    distanceMeters: 6100,
    createdAt: iso(-4320),
    updatedAt: now(),
    availability: [],
    totalAvailable: 0,
    liveConnected: false,
  },
];

function blankAvailability(hospitalId: string): BedAvailabilitySummary[] {
  return (['GENERAL', 'ICU', 'EMERGENCY'] as const).map((category) => ({
    hospitalId,
    category,
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    awaitingCleaning: 0,
    unavailable: 0,
    unknown: 0,
    source: 'DEMO' as const,
    confidence: null,
    lastUpdatedAt: null,
  }));
}

const diagnosticLabs: DiagnosticLabSearchItem[] = [
  {
    id: 'sb-lab-1',
    name: 'Sample Diagnostics — Central Lab',
    addressLine: 'Church Street, Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560001',
    location: { lat: 12.974, lng: 77.6 },
    phone: '+910000000021',
    email: null,
    homeCollectionAvailable: true,
    homeCollectionFee: 199,
    accreditations: ['Sample accreditation'],
    isActive: true,
    verificationStatus: 'UNVERIFIED',
    provenance: provenance(),
    distanceMeters: 2500,
    testCount: 3,
    cheapestVerifiedPrice: 350,
  },
  {
    id: 'sb-lab-2',
    name: 'Sample Health Labs — North',
    addressLine: 'Yelahanka, Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560064',
    location: { lat: 13.1, lng: 77.6 },
    phone: '+910000000022',
    email: null,
    homeCollectionAvailable: false,
    homeCollectionFee: null,
    accreditations: [],
    isActive: true,
    verificationStatus: 'UNVERIFIED',
    provenance: provenance(),
    distanceMeters: 14200,
    testCount: 2,
    cheapestVerifiedPrice: 420,
  },
];

const diagnosticTests: DiagnosticTest[] = [
  {
    id: 'sb-test-cbc',
    labId: null,
    name: 'Complete Blood Count (CBC)',
    slug: 'complete-blood-count',
    category: 'Haematology',
    description: 'Sample catalogue entry.',
    sampleType: 'Blood',
    fastingRequired: false,
    reportTatHours: 24,
    isActive: true,
    provenance: provenance(),
  },
  {
    id: 'sb-test-lipid',
    labId: null,
    name: 'Lipid Profile',
    slug: 'lipid-profile',
    category: 'Biochemistry',
    description: 'Sample catalogue entry.',
    sampleType: 'Blood',
    fastingRequired: true,
    reportTatHours: 24,
    isActive: true,
    provenance: provenance(),
  },
  {
    id: 'sb-test-tsh',
    labId: null,
    name: 'Thyroid Stimulating Hormone (TSH)',
    slug: 'tsh',
    category: 'Hormones',
    description: 'Sample catalogue entry.',
    sampleType: 'Blood',
    fastingRequired: false,
    reportTatHours: 36,
    isActive: true,
    provenance: provenance(),
  },
];

const priceOptions: DiagnosticPriceOption[] = diagnosticLabs.flatMap((lab) =>
  diagnosticTests.slice(0, 2).map((t, i) => ({
    labId: lab.id,
    labName: lab.name,
    labCity: lab.city,
    distanceMeters: lab.distanceMeters,
    testId: t.id,
    testName: t.name,
    amount: 350 + i * 120 + (lab.distanceMeters ?? 0) / 1000,
    currency: 'INR',
    price: null,
    homeCollectionAvailable: lab.homeCollectionAvailable,
    homeCollectionFee: lab.homeCollectionFee,
  })),
);

const doctors: DoctorSearchResultItem[] = [
  {
    id: 'sb-doctor-1',
    userId: null,
    fullName: 'Dr. Sample Rao',
    registrationNumber: null,
    registrationCouncil: null,
    registrationVerified: false,
    registrationSource: null,
    qualifications: [{ degree: 'MBBS', institution: null, year: null }],
    specialities: ['General Physician'],
    yearsExperience: null,
    languages: ['English', 'Hindi'],
    bio: 'Sample directory listing — not a verified practitioner record.',
    hospitalId: null,
    clinicName: 'Sample Clinic',
    addressLine: 'MG Road, Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560001',
    location: ORIGIN,
    phone: '+910000000031',
    consultationFee: 500,
    currency: 'INR',
    isAcceptingAppointments: true,
    isActive: true,
    verificationStatus: 'UNVERIFIED',
    provenance: provenance(),
    distanceMeters: 1800,
    dataSource: 'OSM',
  },
];

const doctorSlots: DoctorAvailabilitySlot[] = [
  {
    id: 'sb-slot-1',
    doctorId: 'sb-doctor-1',
    dayOfWeek: 1,
    startTime: '10:00',
    endTime: '13:00',
    slotMinutes: 20,
    mode: 'IN_PERSON',
    capacity: 6,
    source: 'sandbox',
    lastConfirmedAt: null,
  },
];

// Mutable per-session collections (reset on reload — this is a demo).
let appointments: Appointment[] = [];
let diagnosticBookings: DiagnosticBooking[] = [];
let bloodRequests: BloodRequest[] = [];
let emergencyEvents: EmergencyEvent[] = [];
let notifications: AppNotification[] = seedNotifications();
let familyMembers: FamilyMember[] = [];
let reminders: MedicineReminder[] = [];
let timeline: HealthTimelineEvent[] = [];
let conversations: AiConversation[] = [];

function seedNotifications(): AppNotification[] {
  return [
    {
      id: 'sb-notif-1',
      userId: SANDBOX_USER.id,
      title: 'Welcome to the MEDASTER sandbox',
      body: 'You are viewing sample data. No real alerts, bookings or payments are created here.',
      channel: 'IN_APP',
      status: 'DELIVERED',
      isRead: false,
      data: null,
      createdAt: iso(-30),
    },
  ];
}

function sandboxEmergencyProfile(): EmergencyProfile {
  return {
    id: 'sb-emergency-profile',
    userId: SANDBOX_USER.id,
    fullName: SANDBOX_PROFILE.fullName,
    mobileNumber: '+910000000004',
    alertLanguage: 'en',
    alertMessage: 'MEDASTER sandbox demo alert — this is a simulation and is never sent.',
    sirenId: 'sandbox-siren',
    sensitivity: 'MEDIUM',
    locationPermissionGranted: true,
    testModeEnabled: true,
    featureEnabled: true,
    setupCompletedAt: iso(-60),
    contacts: [
      {
        id: 'sb-contact-1',
        emergencyProfileId: 'sb-emergency-profile',
        name: 'Sample Contact One',
        phone: '+910000000004',
        relationship: 'Friend',
        isVerified: true,
        priority: 1,
        createdAt: iso(-60),
      },
      {
        id: 'sb-contact-2',
        emergencyProfileId: 'sb-emergency-profile',
        name: 'Sample Contact Two',
        phone: '+910000000005',
        relationship: 'Family',
        isVerified: true,
        priority: 2,
        createdAt: iso(-60),
      },
    ],
    createdAt: iso(-60),
    updatedAt: now(),
  };
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

function json(data: unknown, meta?: Record<string, unknown>): Response {
  return new Response(JSON.stringify(meta ? { ok: true, data, meta } : { ok: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ ok: false, error: { code, message } }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function readBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body || typeof init.body !== 'string') return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const SID = () => `sb-${Math.random().toString(36).slice(2, 10)}`;

// ---------------------------------------------------------------------------
// The sandbox "backend"
// ---------------------------------------------------------------------------

/**
 * A fetch-compatible function that serves the demonstration data entirely in
 * the browser. It is only ever wired in while an isolated sandbox session is
 * active; it can never reach production data.
 */
export async function sandboxFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, 'http://sandbox.local');
  const path = url.pathname.replace(/\/$/, '');
  const method = (init?.method ?? 'GET').toUpperCase();

  // --- auth / platform ---
  if (path === '/api/v1/auth/demo') {
    const session = getSandboxSession() ?? (() => {
      startSandbox();
      return getSandboxSession();
    })();
    return json(
      {
        accessToken: session?.token ?? 'sandbox',
        expiresAt: new Date(session?.expiresAt ?? Date.now() + SANDBOX_TTL_MS).toISOString(),
        user: session?.user ?? SANDBOX_USER,
        profile: session?.profile ?? SANDBOX_PROFILE,
      },
      { demoMode: true, sandbox: true },
    );
  }
  if (path === '/api/v1/auth/me') {
    const session = getSandboxSession();
    if (!session) return fail(401, 'UNAUTHORIZED', 'Sandbox session expired.');
    return json({ user: session.user, profile: session.profile });
  }
  if (path === '/api/v1/auth/logout') {
    endSandbox();
    return json({ ok: true });
  }
  if (path === '/api/v1/platform/status') {
    const status: PlatformStatus = {
      mode: 'demo',
      integrations: {
        location: 'NOT_CONNECTED',
        ai: 'NOT_CONNECTED',
        sms: 'NOT_CONNECTED',
        push: 'NOT_CONNECTED',
        storage: 'NOT_CONNECTED',
        redis: 'NOT_CONNECTED',
      },
      providers: { location: 'sandbox', ai: 'sandbox', sms: 'sandbox', storage: 'sandbox' },
      generatedAt: now(),
    };
    return json(status, { sandbox: true });
  }

  if (path === '/api/v1/locations/search') {
    return json([
      { id: 'sb-place-1', name: 'Bengaluru', address: 'Bengaluru, Karnataka, India', lat: ORIGIN.lat, lng: ORIGIN.lng },
    ]);
  }
  if (path === '/api/v1/locations/reverse') {
    return json({ formatted: 'Sample address — Bengaluru, Karnataka, India', city: 'Bengaluru', state: 'Karnataka', postcode: '560001' });
  }
  if (path === '/api/v1/locations/nearby') {
    return json([]);
  }

  // --- users ---
  if (path === '/api/v1/users/me/profile' && method === 'PATCH') {
    const session = getSandboxSession();
    const body = readBody(init);
    const profile: UserProfile = {
      ...(session?.profile ?? SANDBOX_PROFILE),
      fullName: typeof body.fullName === 'string' && body.fullName.trim() ? body.fullName : session?.profile.fullName ?? SANDBOX_PROFILE.fullName,
      preferredLanguage: typeof body.preferredLanguage === 'string' ? (body.preferredLanguage as UserProfile['preferredLanguage']) : session?.profile.preferredLanguage ?? 'en',
      updatedAt: now(),
    };
    if (session) {
      window.localStorage.setItem(SANDBOX_KEY, JSON.stringify({ ...session, profile }));
    }
    return json(profile);
  }

  // --- emergency ---
  if (path === '/api/v1/emergency/profile') {
    if (method === 'PUT') return json(sandboxEmergencyProfile());
    return json(sandboxEmergencyProfile());
  }
  if (path === '/api/v1/emergency/profile/enabled') {
    const body = readBody(init);
    const profile = { ...sandboxEmergencyProfile(), featureEnabled: Boolean(body.featureEnabled) };
    return json(profile);
  }
  if (path === '/api/v1/emergency/events' && method === 'GET') {
    return json(emergencyEvents);
  }
  if (path === '/api/v1/emergency/trigger') {
    const body = readBody(init);
    const triggerType = (body.triggerType as EmergencyTriggerResult['event']['triggerType']) ?? 'MANUAL_SOS';
    const event: EmergencyEvent = {
      id: SID(),
      userId: SANDBOX_USER.id,
      triggerType,
      status: 'SIMULATED',
      isTest: triggerType === 'TEST',
      detectedAt: now(),
      cancelledAt: null,
      resolvedAt: null,
      location: ORIGIN,
      locationAccuracyMeters: 25,
      resolvedAddress: 'Sample address — Bengaluru, Karnataka, India',
      mapLink: null,
      alertMessage: 'MEDASTER sandbox demo alert — simulated, never sent.',
      notifications: [],
    };
    emergencyEvents = [event, ...emergencyEvents];
    const result: EmergencyTriggerResult = {
      event,
      dispatchStarted: false,
      contactsTargeted: 2,
      demoMode: true,
      deliveryPreview: [
        { recipient: '+910000000004', message: 'Simulated sandbox alert — not sent.' },
        { recipient: '+910000000005', message: 'Simulated sandbox alert — not sent.' },
      ],
    };
    return json(result, { sandbox: true });
  }
  const cancelMatch = path.match(/^\/api\/v1\/emergency\/events\/([^/]+)\/cancel$/);
  if (cancelMatch) {
    const event = emergencyEvents.find((e) => e.id === cancelMatch[1]);
    if (!event) return fail(404, 'NOT_FOUND', 'Event not found in the sandbox.');
    const updated = { ...event, status: 'CANCELLED' as const, cancelledAt: now() };
    emergencyEvents = emergencyEvents.map((e) => (e.id === event.id ? updated : e));
    return json(updated);
  }

  // --- notifications ---
  if (path === '/api/v1/notifications' && method === 'GET') {
    return json(notifications);
  }
  const readMatch = path.match(/^\/api\/v1\/notifications\/([^/]+)\/read$/);
  if (readMatch) {
    const n = notifications.find((x) => x.id === readMatch[1]);
    if (n) n.isRead = true;
    return json(n ?? notifications[0]);
  }

  // --- blood bank ---
  if (path === '/api/v1/bloodbank/requests/mine') {
    return json(bloodRequests);
  }
  if (path === '/api/v1/bloodbank/requests' && method === 'POST') {
    const body = readBody(init);
    const created: BloodRequest = {
      id: SID(),
      requesterUserId: SANDBOX_USER.id,
      patientName: String(body.patientName ?? 'Sample Patient'),
      bloodGroup: (body.bloodGroup as BloodRequest['bloodGroup']) ?? 'O+',
      component: (body.component as BloodRequest['component']) ?? 'WHOLE_BLOOD',
      unitsRequired: Number(body.unitsRequired ?? 1),
      hospitalId: null,
      hospitalName: (body.hospitalName as string) ?? null,
      contactName: String(body.contactName ?? 'Demo Patient'),
      contactPhone: String(body.contactPhone ?? '+910000000004'),
      urgency: (body.urgency as BloodRequest['urgency']) ?? 'NORMAL',
      status: 'PENDING',
      location: ORIGIN,
      notes: (body.notes as string) ?? null,
      createdAt: now(),
      updatedAt: now(),
    };
    bloodRequests = [created, ...bloodRequests];
    return json(created);
  }
  const bloodStatusMatch = path.match(/^\/api\/v1\/bloodbank\/requests\/([^/]+)\/status$/);
  if (bloodStatusMatch) {
    const body = readBody(init);
    const req = bloodRequests.find((r) => r.id === bloodStatusMatch[1]);
    if (!req) return fail(404, 'NOT_FOUND', 'Request not found in the sandbox.');
    const updated = { ...req, status: (body.status as BloodRequest['status']) ?? req.status, updatedAt: now() };
    bloodRequests = bloodRequests.map((r) => (r.id === req.id ? updated : r));
    return json(updated);
  }
  if (path === '/api/v1/bloodbank/search') {
    const response: BloodSearchResponse = {
      items: [],
      freshnessWindowMinutes: 0,
      notice: `${SANDBOX_NOTICE} No live facility inventory is available in the sandbox.`,
    };
    return json(response, { sandbox: true });
  }
  if (path === '/api/v1/bloodbank/banks') {
    return json([]);
  }
  if (path === '/api/v1/bloodbank/donors' && method === 'GET') {
    return json([]);
  }
  if (path === '/api/v1/bloodbank/donors' && method === 'POST') {
    return json({ id: SID(), userId: SANDBOX_USER.id, name: 'Demo Donor', phone: '+910000000004', bloodGroup: 'O+', location: ORIGIN, city: 'Bengaluru', isAvailable: true, consentGiven: true, verificationStatus: 'UNVERIFIED', lastDonationDate: null, createdAt: now() });
  }
  if (path === '/api/v1/bloodbank/nearby-hospitals') {
    const response: NearbyFacilityResponse = {
      items: hospitals.map((h) => ({
        id: h.id,
        name: h.name,
        address: h.address.formatted,
        location: h.location,
        distanceMeters: h.distanceMeters ?? null,
        categories: ['hospital'],
        kind: 'HOSPITAL' as const,
      })),
      radiusKm: 10,
      provider: 'sandbox',
      configured: false,
      notice: `${SANDBOX_NOTICE} Directory sample only — no live availability.`,
    };
    return json(response, { sandbox: true });
  }

  // --- hospitals & beds ---
  if (path === '/api/v1/hospitals/search') {
    return json({ items: hospitals, page: 1, pageSize: 20, total: hospitals.length, hasMore: false }, { sandbox: true });
  }
  const hospitalMatch = path.match(/^\/api\/v1\/hospitals\/([^/]+)$/);
  if (hospitalMatch) {
    const hospital = hospitals.find((h) => h.id === hospitalMatch[1]) ?? hospitals[0];
    const detail: HospitalDetailResponse = {
      hospital,
      wards: [{ id: 'sb-ward-1', name: 'General Ward', category: 'GENERAL' }],
      availability: blankAvailability(hospital.id),
      beds: [],
      integrationStatus: { his: 'NOT_CONNECTED', cctv: 'NOT_CONNECTED' },
      liveConnected: false,
      notice: `${SANDBOX_NOTICE} No live bed integration is connected.`,
    };
    return json(detail, { sandbox: true });
  }

  // --- doctors & appointments ---
  if (path === '/api/v1/doctors/search') {
    return json({ items: doctors, radiusKm: 15, provider: 'sandbox', notice: `${SANDBOX_NOTICE} Directory sample only.` }, { sandbox: true });
  }
  const doctorMatch = path.match(/^\/api\/v1\/doctors\/([^/]+)$/);
  if (doctorMatch && doctorMatch[1] !== 'me') {
    return json({ doctor: doctors[0], availability: doctorSlots, notice: SANDBOX_NOTICE }, { sandbox: true });
  }
  if (path === '/api/v1/appointments' && method === 'GET') {
    return json(appointments);
  }
  if (path === '/api/v1/appointments' && method === 'POST') {
    const body = readBody(init);
    const appointment: Appointment = {
      id: SID(),
      userId: SANDBOX_USER.id,
      doctorId: String(body.doctorId ?? 'sb-doctor-1'),
      doctorName: doctors[0].fullName,
      scheduledAt: String(body.scheduledAt ?? iso(1440)),
      durationMinutes: 20,
      mode: (body.mode as Appointment['mode']) ?? 'IN_PERSON',
      status: 'REQUESTED',
      reason: (body.reason as string) ?? null,
      confirmationSource: null,
      confirmationCode: null,
      confirmedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      notes: null,
      createdAt: now(),
      updatedAt: now(),
    };
    appointments = [appointment, ...appointments];
    return json({ appointment, confirmedByProvider: false, notice: `${SANDBOX_NOTICE} The booking stays REQUESTED — no provider was contacted.` }, { sandbox: true });
  }
  const apptStatusMatch = path.match(/^\/api\/v1\/appointments\/([^/]+)\/status$/);
  if (apptStatusMatch) {
    const body = readBody(init);
    const appt = appointments.find((a) => a.id === apptStatusMatch[1]);
    if (!appt) return fail(404, 'NOT_FOUND', 'Appointment not found in the sandbox.');
    const updated = { ...appt, status: (body.status as Appointment['status']) ?? appt.status, updatedAt: now() };
    appointments = appointments.map((a) => (a.id === appt.id ? updated : a));
    return json(updated);
  }

  // --- diagnostics ---
  if (path === '/api/v1/diagnostics/search') {
    const test = url.searchParams.get('test');
    return json(
      {
        labs: diagnosticLabs,
        prices: test ? priceOptions : [],
        notice: `${SANDBOX_NOTICE} Prices are illustrative and not verified.`,
      },
      { sandbox: true },
    );
  }
  if (path === '/api/v1/diagnostics/tests') {
    return json(diagnosticTests);
  }
  const labMatch = path.match(/^\/api\/v1\/diagnostics\/labs\/([^/]+)$/);
  if (labMatch && method === 'GET') {
    const lab: DiagnosticLab = diagnosticLabs.find((l) => l.id === labMatch[1]) ?? diagnosticLabs[0];
    return json({
      lab,
      tests: diagnosticTests.map((t, i) => ({
        ...t,
        price: {
          id: `sb-price-${i}`,
          labId: lab.id,
          testId: t.id,
          amount: 350 + i * 120,
          currency: 'INR',
          source: null,
          sourceUrl: null,
          effectiveFrom: null,
          effectiveTo: null,
          verificationStatus: 'UNVERIFIED' as const,
          verifiedAt: null,
          capturedAt: now(),
        },
      })),
      notice: SANDBOX_NOTICE,
    }, { sandbox: true });
  }
  if (path === '/api/v1/diagnostics/bookings' && method === 'GET') {
    return json(diagnosticBookings);
  }
  if (path === '/api/v1/diagnostics/bookings' && method === 'POST') {
    const body = readBody(init);
    const testIds = Array.isArray(body.testIds) ? (body.testIds as string[]) : [];
    const booking: DiagnosticBooking = {
      id: SID(),
      userId: SANDBOX_USER.id,
      labId: String(body.labId ?? diagnosticLabs[0].id),
      labName: diagnosticLabs.find((l) => l.id === body.labId)?.name ?? diagnosticLabs[0].name,
      scheduledAt: String(body.scheduledAt ?? iso(1440)),
      collectionMode: (body.collectionMode as DiagnosticBooking['collectionMode']) ?? 'LAB_VISIT',
      status: 'REQUESTED',
      addressLine: (body.addressLine as string) ?? null,
      location: ORIGIN,
      totalAmount: null,
      currency: 'INR',
      confirmationSource: null,
      confirmationCode: null,
      confirmedAt: null,
      cancelledAt: null,
      notes: (body.notes as string) ?? null,
      items: testIds.map((id) => ({
        testId: id,
        testName: diagnosticTests.find((t) => t.id === id)?.name ?? 'Sample test',
        amount: null,
        currency: 'INR',
      })),
      report: null,
      createdAt: now(),
      updatedAt: now(),
    };
    diagnosticBookings = [booking, ...diagnosticBookings];
    return json({ booking, confirmedByProvider: false, notice: `${SANDBOX_NOTICE} The booking stays REQUESTED — no lab was contacted.` }, { sandbox: true });
  }
  const bookingStatusMatch = path.match(/^\/api\/v1\/diagnostics\/bookings\/([^/]+)\/status$/);
  if (bookingStatusMatch) {
    const body = readBody(init);
    const booking = diagnosticBookings.find((b) => b.id === bookingStatusMatch[1]);
    if (!booking) return fail(404, 'NOT_FOUND', 'Booking not found in the sandbox.');
    const updated = { ...booking, status: (body.status as DiagnosticBooking['status']) ?? booking.status, updatedAt: now() };
    diagnosticBookings = diagnosticBookings.map((b) => (b.id === booking.id ? updated : b));
    return json(updated);
  }
  const reportMatch = path.match(/^\/api\/v1\/diagnostics\/bookings\/([^/]+)\/report$/);
  if (reportMatch && method === 'GET') {
    const booking = diagnosticBookings.find((b) => b.id === reportMatch[1]);
    if (!booking?.report) {
      return fail(404, 'NOT_FOUND', 'No report exists yet in the sandbox.');
    }
    return json(booking.report);
  }

  // --- family, reminders, timeline, consents ---
  if (path === '/api/v1/family' && method === 'GET') {
    const response: FamilyOverviewResponse = {
      members: familyMembers.map((member) => ({
        member,
        reminders: reminders.filter((r) => r.familyMemberId === member.id),
        recentEvents: timeline.filter((t) => t.familyMemberId === member.id).slice(0, 5),
      })),
      consents: defaultConsents(),
      notice: SANDBOX_NOTICE,
    };
    return json(response, { sandbox: true });
  }
  if (path === '/api/v1/family/members' && method === 'POST') {
    const body = readBody(init);
    const member: FamilyMember = {
      id: SID(),
      ownerUserId: SANDBOX_USER.id,
      linkedUserId: null,
      fullName: String(body.fullName ?? 'Sample Family Member'),
      relation: (body.relation as FamilyMember['relation']) ?? 'OTHER',
      dateOfBirth: (body.dateOfBirth as string) ?? null,
      gender: (body.gender as FamilyMember['gender']) ?? null,
      bloodGroup: (body.bloodGroup as FamilyMember['bloodGroup']) ?? null,
      identityMasked: false,
      allergies: Array.isArray(body.allergies) ? (body.allergies as string[]) : [],
      conditions: Array.isArray(body.conditions) ? (body.conditions as string[]) : [],
      emergencyContactPhone: (body.emergencyContactPhone as string) ?? null,
      avatarUrl: null,
      consentVersion: null,
      consentedAt: null,
      isActive: true,
      createdAt: now(),
      updatedAt: now(),
    };
    familyMembers = [...familyMembers, member];
    return json(member);
  }
  const memberMatch = path.match(/^\/api\/v1\/family\/members\/([^/]+)$/);
  if (memberMatch && method === 'DELETE') {
    familyMembers = familyMembers.filter((m) => m.id !== memberMatch[1]);
    return json({ ok: true });
  }
  if (path === '/api/v1/family/reminders' && method === 'GET') {
    return json(reminders);
  }
  if (path === '/api/v1/family/reminders' && method === 'POST') {
    const body = readBody(init);
    const reminder: MedicineReminder = {
      id: SID(),
      userId: SANDBOX_USER.id,
      familyMemberId: (body.familyMemberId as string) ?? null,
      medicineName: String(body.medicineName ?? 'Sample medicine'),
      dosage: (body.dosage as string) ?? null,
      instructions: (body.instructions as string) ?? null,
      frequency: (body.frequency as MedicineReminder['frequency']) ?? 'DAILY',
      times: Array.isArray(body.times) ? (body.times as string[]) : ['09:00'],
      daysOfWeek: Array.isArray(body.daysOfWeek) ? (body.daysOfWeek as number[]) : [],
      startDate: String(body.startDate ?? now()),
      endDate: (body.endDate as string) ?? null,
      isActive: true,
      lastTakenAt: null,
      lastNotifiedAt: null,
      createdAt: now(),
      updatedAt: now(),
    };
    reminders = [...reminders, reminder];
    return json(reminder);
  }
  const reminderMatch = path.match(/^\/api\/v1\/family\/reminders\/([^/]+)$/);
  if (reminderMatch) {
    if (method === 'DELETE') {
      reminders = reminders.filter((r) => r.id !== reminderMatch[1]);
      return json({ ok: true });
    }
    const body = readBody(init);
    const existing = reminders.find((r) => r.id === reminderMatch[1]);
    if (!existing) return fail(404, 'NOT_FOUND', 'Reminder not found in the sandbox.');
    const updated = { ...existing, ...(body as Partial<MedicineReminder>), updatedAt: now() };
    reminders = reminders.map((r) => (r.id === existing.id ? updated : r));
    return json(updated);
  }
  if (path === '/api/v1/family/timeline') {
    if (method === 'POST') {
      const body = readBody(init);
      const event: HealthTimelineEvent = {
        id: SID(),
        userId: SANDBOX_USER.id,
        familyMemberId: (body.familyMemberId as string) ?? null,
        kind: (body.kind as HealthTimelineEvent['kind']) ?? 'NOTE',
        title: String(body.title ?? 'Sample event'),
        summary: (body.summary as string) ?? null,
        occurredAt: String(body.occurredAt ?? now()),
        sourceType: 'sandbox',
        sourceId: null,
        data: null,
        createdAt: now(),
      };
      timeline = [event, ...timeline];
      return json(event);
    }
    return json(timeline);
  }
  if (path === '/api/v1/family/consents') {
    if (method === 'PUT') {
      const body = readBody(init);
      const scope = (body.scope as ConsentRecord['scope']) ?? 'DATA_PROCESSING';
      return json({
        id: `sb-consent-${scope}`,
        userId: SANDBOX_USER.id,
        scope,
        granted: Boolean(body.granted),
        version: 'sandbox-1',
        grantedAt: body.granted ? now() : null,
        revokedAt: body.granted ? null : now(),
        updatedAt: now(),
      });
    }
    return json(defaultConsents());
  }

  // --- emergency health ID ---
  if (path === '/api/v1/health-id/me' && method === 'GET') {
    return json(null);
  }
  if (path === '/api/v1/health-id/me' && method === 'PUT') {
    const body = readBody(init);
    const healthId: EmergencyHealthId = {
      id: 'sb-health-id',
      userId: SANDBOX_USER.id,
      publicToken: 'SANDBOX-HEALTH-ID',
      bloodGroup: (body.bloodGroup as EmergencyHealthId['bloodGroup']) ?? null,
      allergies: Array.isArray(body.allergies) ? (body.allergies as string[]) : [],
      conditions: Array.isArray(body.conditions) ? (body.conditions as string[]) : [],
      medications: Array.isArray(body.medications) ? (body.medications as string[]) : [],
      organDonor: Boolean(body.organDonor),
      contacts: [],
      isActive: body.isActive !== false,
      pinRequired: false,
      expiresAt: (body.expiresAt as string) ?? null,
      lastAccessedAt: null,
      updatedAt: now(),
    };
    return json(healthId);
  }
  if (path.startsWith('/api/v1/health-id/resolve/')) {
    return json({ record: null, found: false, reason: 'NOT_FOUND' });
  }

  // --- documents (health locker) ---
  if (path === '/api/v1/documents' && method === 'GET') {
    return json([]);
  }
  if (path === '/api/v1/documents' && method === 'POST') {
    const body = readBody(init);
    return json({
      id: SID(),
      userId: SANDBOX_USER.id,
      kind: (body.kind as 'PRESCRIPTION' | 'MEDICINE' | 'LAB_REPORT' | 'OTHER') ?? 'OTHER',
      fileName: String(body.fileName ?? 'sample-file'),
      mimeType: String(body.mimeType ?? 'application/pdf'),
      sizeBytes: typeof body.dataBase64 === 'string' ? Math.floor(body.dataBase64.length * 0.75) : 0,
      url: '#',
      createdAt: now(),
    });
  }
  const docMatch = path.match(/^\/api\/v1\/documents\/([^/]+)$/);
  if (docMatch && method === 'DELETE') {
    return json({ deleted: true });
  }

  // --- MEDASTER AI ---
  if (path === '/api/v1/ai/conversations' && method === 'GET') {
    return json(conversations);
  }
  if (path === '/api/v1/ai/conversations' && method === 'POST') {
    const body = readBody(init);
    const conversation: AiConversation = {
      id: SID(),
      userId: SANDBOX_USER.id,
      title: String(body.title ?? 'New conversation'),
      createdAt: now(),
      updatedAt: now(),
    };
    conversations = [conversation, ...conversations];
    return json(conversation);
  }
  const convoMessagesMatch = path.match(/^\/api\/v1\/ai\/conversations\/([^/]+)\/messages$/);
  if (convoMessagesMatch && method === 'GET') {
    return json([]);
  }
  if (path === '/api/v1/ai/messages' && method === 'POST') {
    const body = readBody(init);
    const conversationId = (body.conversationId as string) ?? SID();
    const content = String(body.content ?? '');
    const conversation: AiConversation = {
      id: conversationId,
      userId: SANDBOX_USER.id,
      title: conversations.find((c) => c.id === conversationId)?.title ?? (content.slice(0, 40) || 'Sandbox conversation'),
      createdAt: now(),
      updatedAt: now(),
      lastMessagePreview: content.slice(0, 120),
    };
    if (!conversations.some((c) => c.id === conversationId)) conversations = [conversation, ...conversations];
    const userMessage: AiMessage = {
      id: SID(),
      conversationId,
      role: 'USER',
      kind: 'TEXT',
      content,
      attachments: [],
      createdAt: now(),
    };
    const assistantMessage: AiMessage = {
      id: SID(),
      conversationId,
      role: 'ASSISTANT',
      kind: 'TEXT',
      content:
        'This is the MEDASTER sandbox assistant. General information only — it is not medical advice, and no live provider was contacted. In production this reply comes from the configured AI provider.',
      attachments: [],
      safety: {
        isMedicalAdvice: false,
        disclaimer: 'Sandbox sample response. Not medical advice. In an emergency call your local emergency number.',
        urgency: 'NONE',
        warnings: [],
      },
      createdAt: now(),
    };
    return json({ conversation, userMessage, assistantMessage }, { sandbox: true });
  }
  if (path === '/api/v1/ai/medicine/explain') {
    const body = readBody(init);
    const info: MedicineInfo = {
      query: String(body.query ?? ''),
      genericName: null,
      brandNames: [],
      commonUse: null,
      strength: null,
      commonSideEffects: [],
      precautions: [],
      storage: null,
      interactions: [],
      source: 'sandbox',
      confidence: 0,
      uncertain: true,
    };
    return json(info, { sandbox: true });
  }
  if (path === '/api/v1/ai/prescription/explain') {
    const extraction: PrescriptionExtraction = {
      id: SID(),
      documentId: 'sb-doc',
      rawText: '',
      medicines: [],
      doctorInstructions: null,
      ocrProvider: 'sandbox',
      confidence: null,
      notice: 'Prescription reading is unavailable in the sandbox — no OCR provider is connected.',
      isDemo: true,
      createdAt: now(),
    };
    return json(extraction, { sandbox: true });
  }

  // --- admin ---
  if (path === '/api/v1/admin/overview') {
    return json({
      counts: { users: 1, hospitals: hospitals.length, bloodBanks: 0, donors: 0, emergencyEvents: emergencyEvents.length, bloodRequests: bloodRequests.length, aiConversations: conversations.length },
      integrations: { location: 'NOT_CONNECTED', ai: 'NOT_CONNECTED', sms: 'NOT_CONNECTED', push: 'NOT_CONNECTED', storage: 'NOT_CONNECTED', redis: 'NOT_CONNECTED' },
      recentEmergencyEvents: emergencyEvents.slice(0, 5),
      recentBloodRequests: bloodRequests.slice(0, 5),
    }, { sandbox: true });
  }
  if (path.startsWith('/api/v1/admin/export')) {
    return new Response('sandbox,export,not,available\n', {
      status: 200,
      headers: { 'content-type': 'text/csv' },
    });
  }
  if (path.startsWith('/api/v1/admin/')) {
    // Remaining admin listings return empty, paginated envelopes.
    return json({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false }, { sandbox: true });
  }

  return fail(404, 'SANDBOX_ROUTE_NOT_FOUND', `The sandbox does not implement ${method} ${path}.`);
}

function defaultConsents(): ConsentRecord[] {
  const scopes: ConsentRecord['scope'][] = ['FAMILY_SHARING', 'EMERGENCY_ACCESS', 'DATA_PROCESSING', 'LOCATION'];
  return scopes.map((scope) => ({
    id: `sb-consent-${scope}`,
    userId: SANDBOX_USER.id,
    scope,
    granted: scope !== 'FAMILY_SHARING',
    version: 'sandbox-1',
    grantedAt: scope !== 'FAMILY_SHARING' ? now() : null,
    revokedAt: null,
    updatedAt: now(),
  }));
}
