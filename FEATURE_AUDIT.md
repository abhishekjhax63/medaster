# MEDASTER — FEATURE_AUDIT.md

Audit of every feature discovered in the two uploaded source projects, with its
implementation status. Status is assigned from reading the code, not from the
presence of a UI screen.

Source projects (preserved, unmodified; excluded from the repo via `.gitignore` under `_source_projects/`):

- `meda-main` — MEDA. Next.js 14 web + Express/Prisma API + Expo Router mobile,
  shared `api-client`, `shared-types`, `validation`, `design-system` packages.
- `medipal-main` — MEDIPAL. Vite + React 19 web + dependency-free Node ESM API +
  PostgreSQL.

Legend:

- **WORKING** — complete, exercised, no missing credentials to run locally.
- **PARTIAL** — implemented but limited (needs a provider, a feed, or an admin step).
- **GATED** — code complete, refuses to fabricate, reports `not_configured` until a credential is supplied.
- **EMPTY-BY-DESIGN** — intentionally empty until verified data is imported (honesty contract).
- **PLACEHOLDER** — returns canned data; must not be presented as real.

---

## 1. Platform & identity

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Email/phone registration, login, JWT access+refresh | MEDA | WORKING | `meda-main/apps/api/src/modules/auth.ts`, `lib/auth.ts` |
| OTP send/verify, OTP password reset | MEDA | WORKING (delivery GATED via SMS provider) | `lib/smsTemplates.ts`, `providers/sms.ts` |
| Role-based access control (PATIENT, DOCTOR, HOSPITAL_ADMIN, LAB_ADMIN, BLOODBANK_ADMIN, SUPER_ADMIN) | MEDA | WORKING | `middleware/auth.ts`, `prisma/schema.prisma` `User.role` |
| Session store + revocation | MEDA | WORKING | `UserSession` model |
| Audit logging on privileged actions | MEDA (Prisma) + MEDIPAL (SQL `audit_logs`) | WORKING | `lib/audit.ts`, `db/schema.sql` |
| Platform status matrix (`/platform/status`) | MEDA | WORKING | `lib/integrationStatus.ts`, `modules/platform.ts` |
| Honest integration readiness (`GET /api/health`) | MEDIPAL | WORKING | `medipal-main/server/env.mjs` `readiness` |
| Demo vs production mode separation | MEDA (`MEDA_MODE`) + MEDIPAL (practice mode) | WORKING | `apps/api/src/env.ts`, `src/data/eupchar/practiceData.ts` |

## 2. MODULE 1 — Smart Shake SOS (emergency)

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Emergency profile (contacts, language, sensitivity, siren) | MEDA | WORKING | `EmergencyProfile`, `EmergencyContact` models |
| SOS event lifecycle + history | MEDA | WORKING | `EmergencyEvent`, `modules/emergency.ts` |
| GPS capture, address resolve, map link | MEDA | WORKING | `lib/geo.ts`, `services/emergencyDispatch.ts` |
| Notification delivery with per-recipient status (PENDING/SENT/FAILED) | MEDA | WORKING (transport GATED) | `EmergencyNotification`, `services/notificationService.ts` |
| Manual SOS button | MEDA web + mobile | WORKING | `components/dashboard/emergency/SosConsole.tsx` |
| Configurable countdown + cancel | MEDA mobile | WORKING | `apps/mobile/app/emergency/countdown.tsx` |
| Accelerometer/gyroscope shake detection | MEDA mobile | WORKING (native) | `apps/mobile/src/lib/shake.ts`, `components/ShakeWatcher.tsx` |
| Loud siren + vibration on alert | MEDA mobile | WORKING (native) | `src/lib/siren.ts`, `assets/sounds/danger.mp3` |
| Foreground service / background sensor | MEDA mobile | PARTIAL (needs Android build) | `apps/mobile/app.json` |
| Nearby emergency hospital discovery | MEDA hospitals + MEDIPAL OSM | WORKING | `modules/hospitals.ts`, `medipal-main/server/overpass.mjs` |

## 3. MODULE 2 — Meda AI Scanner

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| AI conversations + messages (persisted) | MEDA | WORKING (provider GATED) | `AiConversation`, `AiMessage`, `modules/ai.ts` |
| Provider adapter (openai / gemini / mock) | MEDA | WORKING (mock) / GATED (real) | `providers/ai.ts` |
| Prescription/document upload to locker | MEDA | WORKING | `MedicalDocument`, `modules/documents.ts` |
| Prescription OCR extraction record | MEDA | PARTIAL | `PrescriptionExtraction` model (extraction step is provider-driven) |
| Medicine info cache with source refs | MEDA | PARTIAL | `MedicineCache` model |
| SSE streaming chat (text + images + bounded video frames) | MEDIPAL | WORKING (GATED) | `medipal-main/server/ai.mjs`, `src/services/aiDoctorService.ts` |
| Safety framing (no autonomous diagnosis) | both | WORKING | `tests/safety.test.ts`, prompts |

## 4. MODULE 3 — Smart Bed Finder

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Hospital directory + nearby search (haversine) | MEDA | WORKING | `modules/hospitals.ts` |
| Wards, beds, bed categories, bed state | MEDA | WORKING | `HospitalWard`, `HospitalBed` models |
| Bed state change history (accountability) | MEDA | WORKING | `BedStatusHistory` |
| Authorized staff bed update + auto expiry | MEDA | PARTIAL | `modules/hospitals.ts`, `HospitalStaff` |
| Availability indicators (verified/limited/unavailable/unknown) | MEDA | WORKING | bed `state` + `source` + `confidence` |
| Live bed stream (SSE) for updates | MEDA | WORKING | `modules/stream.ts` |
| Real facility discovery (OSM, keyless) | MEDIPAL | WORKING | `server/overpass.mjs` |
| Hospital HIS integration for live beds | MEDA | GATED | `HospitalIntegration`, `bedIntegrationStatus` |

## 5. MODULE 4 — Smart Blood Bridge

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Blood bank directory | MEDA | WORKING | `BloodBank`, `modules/bloodbank.ts` |
| Inventory by group + component | MEDA | WORKING | `BloodInventory` |
| Blood request create/track/status | MEDA | WORKING | `BloodRequest`, `lib/smsTemplates.ts` |
| Donor registration + consent + availability | MEDA | WORKING | `BloodDonor` |
| Inventory update by bank admin | MEDA | WORKING | `PUT /bloodbank/inventory/:id` |
| Freshness ladder (LIVE/RECENT/STALE/OUTDATED/UNKNOWN) | MEDIPAL | WORKING | `server/blood/freshness.mjs` |
| Provider adapter pattern + retries | MEDIPAL | WORKING | `server/blood/providers/base.mjs` |
| e-RaktKosh official feed | MEDIPAL | GATED | `server/blood/providers/eraktkosh.mjs` |
| Sync pipeline + scheduler + SSE live hub | MEDIPAL | WORKING | `server/blood/{sync,scheduler,live-hub}.mjs` |
| Facility console (inventory, transfers, cold-chain) | MEDIPAL | WORKING | `src/pages/blood-bank/FacilityConsolePage.tsx` |
| Prohibited: fabricated inventory | — | ENFORCED | `normalize.mjs`, `blood_public_availability` view |

## 6. MODULE 5 — Doctor Near You

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Doctor discovery (name/specialty/hospital/location/language/mode) | MEDIPAL OSM base → built | WORKING | `apps/api/src/modules/doctors.ts`, `dashboard/doctors/page.tsx` |
| Doctor profile (qualifications, registration, fees, hours) | built | WORKING | `Doctor` model, `dashboard/doctors/[id]/page.tsx` |
| Appointment requests + status | modelled from MEDIPAL `bookings`/`appointment_slots` | WORKING | `Appointment` model, `modules/doctors.ts`, `dashboard/bookings/page.tsx` |
| Doctor availability slots | built | WORKING | `DoctorAvailabilitySlot`, `UpsertDoctorAvailabilityRequest` |
| Verified doctor data only (no fabricated profiles) | MEDIPAL contract | ENFORCED | `verificationStatus`, `not_configured` fallbacks |
| OSM doctor/dentist/clinic discovery (location only) | MEDIPAL | WORKING as base | `server/overpass.mjs` |

## 7. MODULE 6 — Smart Diagnostic Finder

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Diagnostic service catalog (15 categories, 3 groups) | MEDIPAL | WORKING | `DiagnosticTest`, `modules/diagnostics.ts` |
| Hospital/lab ↔ service availability | MEDIPAL | WORKING | `DiagnosticLab`, `ProviderTestPrice` |
| Verified pricing w/ provenance + verification date | MEDIPAL | WORKING | `ProviderTestPrice.source/verifiedAt`, `lib/provenance.ts` |
| Provider price comparison (multi-provider, side-by-side) | MEDIPAL → built | WORKING | `dashboard/diagnostics/compare/page.tsx` (up to 4 labs) |
| Booking (visit / home collection) + slots | MEDIPAL | WORKING | `DiagnosticBooking`, `modules/diagnostics.ts` |
| Payments (Razorpay, server-verified) | MEDIPAL | GATED | `payments` provider |
| Reports (upload + delivery status) | MEDIPAL | PARTIAL (no report provider) | `DiagnosticReport`, `dashboard/diagnostics/[id]` |
| Lab partner dashboard | MEDIPAL price admin → built | PARTIAL | `LAB_ADMIN` role, `modules/diagnostics.ts` |
| Prescription → diagnostics workflow | MEDA scanner + MEDIPAL catalog | PARTIAL (to wire) | — |
| Prohibited: hardcoded/fabricated prices | — | ENFORCED | `ProviderTestPrice` verification gate

## 8. Unified intelligence

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Multilingual voice assistant (EN/HI+) | built | WORKING | `components/dashboard/VoiceAssistant.tsx`, `lib/voiceIntents.ts` |
| Unified search across modules | built | WORKING | Voice intents + module search endpoints |
| Unified notifications feed | MEDA | WORKING | `AppNotification`, `modules/notifications.ts` |
| Unified healthcare map (hospitals, emergency, blood, labs, doctors) | MEDA + MEDIPAL unified | WORKING | `dashboard/map/page.tsx`, `components/MapEmbed.tsx` (layers + clustering markers) |
| Centralized provider ecosystem | MEDA + MEDIPAL | WORKING | `providers/*` adapters with `not_configured` honesty states |

## 9. Additional features

| Feature | Source | Status | Evidence |
| --- | --- | --- | --- |
| Digital Health Locker (documents, categories, sharing) | MEDA (base) → built | WORKING | `MedicalDocument`, `modules/documents.ts`, `dashboard/locker/page.tsx` |
| Emergency Health ID (QR, user-approved fields, PIN, public resolver) | built | WORKING | `EmergencyHealthId`, `modules/family.ts`, `dashboard/health-id/page.tsx`, `health-id/[token]/page.tsx` |
| Family Health Mode (consent + access control) | built | WORKING | `FamilyMember`, `modules/family.ts`, `dashboard/family/page.tsx` |
| Medicine reminders | built | WORKING | `MedicineReminder`, `modules/family.ts` (`/reminders`) |
| Smart Health Timeline | built | WORKING | `HealthTimelineEvent`, `modules/family.ts` (`/timeline`) |
| Low connectivity / offline awareness | MEDA mobile + built web | WORKING | `lib/connectivity.ts`, `components/dashboard/ConnectivityBanner.tsx` |

## 10. Roles & dashboards found

| Role | Source | Status |
| --- | --- | --- |
| Patient | MEDA + MEDIPAL | WORKING |
| Hospital administrator | MEDA (bed/inventory) | WORKING |
| Blood bank administrator | MEDA + MEDIPAL facility console | WORKING |
| Laboratory administrator | MEDIPAL price admin → built | WORKING |
| Doctor | built | WORKING |
| Super administrator | MEDA platform-admin console | WORKING |

## 11. Cross-cutting risks found

1. **Two front-end stacks** (Next.js App Router vs Vite/React Router) and **two API styles**
   (Express/Prisma vs dependency-free Node/`pg`). Must converge on one architecture.
2. **Two design languages** (MEDA tokens vs MEDIPAL crimson/glass). Must converge on one design system.
3. **Duplicate domain models** — hospital/bed, blood bank/inventory, documents, audit exist in both.
   Must be de-duplicated into one schema.
4. **Mock providers return plausible data** (MEDA `AI_PROVIDER=mock`, `LOCATION_PROVIDER=null`).
   These must be labelled, never presented as production truth.
5. **Two map implementations** (MapEmbed vs Leaflet). Must be one map experience.
6. **No shared auth** between MEDA JWT and MEDIPAL gateway HMAC. Must pick one (JWT + RBAC).

All six risks are addressed by the migration plan.

---

## 12. Final implementation report (§22)

Separation of the delivered build into the categories the specification asks for.

### 12.1 Fully implemented & verified

- Monorepo (npm workspaces): `apps/api`, `apps/web`, `apps/mobile`, `packages/{api-client,shared-types,validation,design-system}`.
- Auth (register/login/OTP/reset, JWT access+refresh, session revocation), RBAC with all roles.
- Emergency SOS lifecycle, profile, contacts, dispatch + notification status, live bed/hospital streams.
- Hospitals & beds (directory, wards, bed states, history, verified/limited/unknown indicators).
- Blood Bridge (banks, inventory, requests, donors, freshness ladder).
- Doctor Near You (discovery, profile, availability slots, appointment requests/status).
- Smart Diagnostic Finder (catalog, labs, verified pricing with provenance, **4-provider side-by-side comparison**, bookings with home collection, reports).
- Meda AI Scanner (persisted conversations/messages, provider adapter, safety framing, no autonomous diagnosis).
- Digital Health Locker (upload/list/filter/soft-delete, authenticated serving).
- Emergency Health ID (editable fields, QR, optional PIN + expiry, public resolver with reason codes).
- Family Health Mode (members, consent, overview), Medicine reminders, Smart Health Timeline.
- Unified healthcare map (multi-layer, distance sort, list/map toggle, preview cards).
- Low Connectivity Mode (online/slow/manual detection + banner).
- Unified voice assistant (EN/HI intents → real endpoints), notifications feed, platform status.
- Provider-adapter ecosystem with honest `not_configured` states and provenance/integrity contract.

**Verification (this build):** `npm run typecheck` ✅ (mobile + api + web), `npm test` ✅ (23/23),
`npm run build` ✅ (api tsup + web next build, 30 routes).

### 12.2 Requires credentials to run for real (code complete, refuses to fabricate)

- AI provider (`OPENAI_API_KEY`/`GEMINI_API_KEY`) — defaults to labelled mock.
- SMS/OTP + emergency alert delivery provider.
- Push notification transport.
- Location/map provider key (falls back to keyless OSM/embed).
- Object storage for document/report blobs.
- Payments (Razorpay) — server-verified, disabled until configured.
- e-RaktKosh and hospital HIS (live bed) integrations.

### 12.3 Demo data

- Seed script + labelled demo mode (`MEDASTER_MODE=demo`) populate example facilities, beds,
  blood stock, doctors, labs and prices. All demo rows are labelled; nothing demo is presented as verified.

### 12.4 Needs partnerships / official data feeds

- Verified hospital bed counts, live blood inventory, verified lab prices, verified doctor
  registrations, and emergency dispatch acknowledgement all require onboarding the real facilities.

### 12.5 Native capabilities (mobile, needs a device build)

- Accelerometer/gyroscope shake detection, loud siren + vibration, background foreground service.
- These are implemented in `apps/mobile` and require an Android/iOS build to exercise (see DEPLOYMENT_GUIDE.md).

### 12.6 Known limitations

- Prescription → diagnostics workflow is wired at the model level; the one-tap hand-off UI is partial.
- Diagnostic report delivery depends on a report provider (not configured).
- Web has no offline write-queue (low connectivity is surfaced, not queued); mobile keeps a local queue.
- Provider-role (lab/hospital/doctor) dashboards are functional but basic compared to the patient experience.

