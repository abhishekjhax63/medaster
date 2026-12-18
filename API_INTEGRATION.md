# MEDASTER — API_INTEGRATION.md

Every external integration point and the app's own REST surface. Each provider is
behind an adapter; when credentials are missing MEDASTER reports the capability as
not configured and never fabricates a result.

Primary sources: `apps/api/src/env.ts`, `.env.example`, `apps/api/src/providers/*`,
`apps/api/src/lib/integrationStatus.ts`, and the route modules under
`apps/api/src/modules/`.

## 1. Provider integrations

### 1.1 AI (Meda AI Scanner) — `apps/api/src/providers/ai.ts`

| | |
| --- | --- |
| Selector | `AI_PROVIDER` — `openai` \| `gemini` \| `mock` (default `mock`) |
| Credentials | `AI_API_KEY` |
| Models | `AI_MODEL` (default `gemini-flash-latest`), `AI_VISION_MODEL` (default `gemini-flash-latest`) |
| Implementations | `MockAiProvider` (offline, `name: 'mock'`), `OpenAiProvider` (`api.openai.com/v1/chat/completions`), `GeminiProvider` (`generativelanguage.googleapis.com`, key via `x-goog-api-key`) |
| Selection logic | `buildProvider()` returns openai+key / gemini+key, otherwise the mock provider |
| Honest fallback | With no key the mock provider answers offline and says so; platform status reports AI as `DEGRADED` while the provider is `mock` (see `apps/api/src/lib/integrationStatus.ts`) |
| Safety | `MEDA_AI_SYSTEM_PROMPT` forbids autonomous diagnosis/prescription; `detectEmergency()` flags red-flag text and routes to call 112/108 |
| Example values | `AI_PROVIDER=gemini`, `AI_API_KEY=AQ.…` (AI Studio keys start with `AQ.`; legacy `AIza…` also accepted), `AI_MODEL=gemini-flash-latest` |

### 1.2 SMS (emergency alerts / OTP) — `apps/api/src/providers/sms.ts`

| | |
| --- | --- |
| Selector | `SMS_PROVIDER` — `twilio` \| `msg91` \| `fast2sms` \| `console` (default `console`) |
| Credentials | `SMS_API_KEY`, `SMS_API_SECRET`, `SMS_SENDER_ID`; provider-specific `TWILIO_ACCOUNT_SID`, `TWILIO_FROM_NUMBER`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` |
| Implementations | `ConsoleSmsProvider` (logs only, `configured: false`), `TwilioSmsProvider`, `Msg91SmsProvider`, `Fast2SmsProvider` (Quick SMS route `route=q`; strips `+91`/`0091`/`91`; validates a 10-digit number) |
| Honest fallback | Console provider records status `SIMULATED` only. Status is one of `SENT` / `SIMULATED` / `FAILED` — **never** `DELIVERED` (delivery callbacks are not implemented) |
| Example values | `SMS_PROVIDER=fast2sms`, `SMS_API_KEY=…`, `SMS_SENDER_ID=FSTSMS` |
| Notes | OTP and password reset reuse this adapter. Operators may require DLT registration and an approved 6-character sender id before delivering transactional SMS |

### 1.3 Push notifications — `apps/api/src/providers/push.ts`

| | |
| --- | --- |
| Selector | Console by default; Expo when `EXPO_ACCESS_TOKEN` is present |
| Credentials | `EXPO_ACCESS_TOKEN`; `PUSH_NOTIFICATION_CONFIG` reserved for future providers |
| Implementations | `ConsolePushProvider` (`SIMULATED`), `ExpoPushProvider` (`exp.host/--/api/v2/push/send`) |
| Honest fallback | A push is never reported `DELIVERED` without a provider receipt; console records `SIMULATED` |
| Example values | `EXPO_ACCESS_TOKEN=ExponentPushToken[…]` (leave empty for console/`SIMULATED`) |

### 1.4 Location / maps — `apps/api/src/providers/location.ts` (+ web map)

| | |
| --- | --- |
| Server selector | `LOCATION_PROVIDER` — `geoapify` \| `google` \| `osm` \| `none` (default `geoapify`) |
| Server credential | `LOCATION_API_KEY` |
| Implementations | `GeoapifyProvider` (autocomplete/reverse/nearby/route), `GoogleProvider`, `OsmProvider` (keyless: Nominatim + Overpass, `configured: true`), `NullProvider` (`name: 'none'`, `configured: false`) |
| Honest fallback | `none` → `NullProvider`; platform status shows location `NOT_CONNECTED` when the provider is unconfigured |
| Web map tiles | `NEXT_PUBLIC_MAPS_PROVIDER`, `NEXT_PUBLIC_MAPS_API_KEY` (browser-exposed; use a separate restricted key) |
| Example values | `LOCATION_PROVIDER=geoapify`, `LOCATION_API_KEY=…`, `NEXT_PUBLIC_MAPS_API_KEY=…` |

### 1.5 Object storage (documents / prescription uploads) — `apps/api/src/providers/storage.ts`

| | |
| --- | --- |
| Selector | `STORAGE_DRIVER` — `local` \| `s3` (default `local`) |
| Credentials | `STORAGE_LOCAL_DIR` (default `./storage`); reserved: `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `OBJECT_STORAGE_CONFIG` |
| Implementations | `LocalStorageDriver` only. Keys are `join(userId, uuid+ext)`; `urlFor()` returns `/api/v1/documents/<encoded key>` |
| Honest fallback | `STORAGE_DRIVER=s3` **throws at startup** ("S3 storage is not implemented") instead of silently using ephemeral local disk |
| Example values | `STORAGE_DRIVER=local`, `STORAGE_LOCAL_DIR=./storage` |

### 1.6 Blood data

There is **no external blood-data provider adapter in this repository.** The
`apps/api/src/providers/` directory contains only AI, location, push, SMS and
storage. Blood availability, inventory, donors and requests are served from the
platform database (`BloodBank`, `BloodInventory`, `BloodDonor`, `BloodRequest`)
written by bank admins and donors, and labelled with provenance/freshness.

- `FEATURE_AUDIT.md` and `MIGRATION_PLAN.md` describe an e-RaktKosh / provider-sync
  architecture ported from MEDIPAL — that adapter is **not implemented here**.
- Honesty behaviour that **is** implemented: non-demo search filters to
  `verificationStatus: 'VERIFIED'` and `isDemo: false`; donor reads mask phone
  numbers; stock status is derived (`stockStatusFromUnits`) and every reply carries
  `notice`/provenance so a caller knows the figure is reported, not guaranteed.

### 1.7 Hospital HIS & CCTV (Phase 8, optional) — `apps/api/src/modules/hospitals.ts`

| | |
| --- | --- |
| HIS webhook | `POST /api/v1/hospitals/integrations/his/webhook`, HMAC signed via `x-meda-signature` against `HIS_WEBHOOK_SECRET` |
| CCTV/vision ingest | `POST /api/v1/hospitals/integrations/cctv/ingest`, token `x-meda-cctv-token` against `CCTV_INGEST_TOKEN`; `VISION_SERVICE_URL` reserved; `CONFIDENCE_THRESHOLD = 0.75` |
| Honesty | Live bed counts are shown only when `hasLiveBedIntegration` is true **and** `bedIntegrationStatus === 'CONNECTED'`. Integration credentials/stream URLs are encrypted at rest and never returned to clients. Camera configuration alone provides no live detection |

### 1.8 Cross-cutting / infrastructure env

| Var | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | Prisma datasource | `file:./dev.db` (SQLite); prod PostgreSQL example in `.env.example` |
| `REDIS_URL` | BullMQ/Redis for queue + multi-instance SSE | empty → in-process queue |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing / lifetime | `medaster-dev-secret-change-me`, `7d` |
| `OTP_TTL_SECONDS` | OTP lifetime | `300` |
| `MEDASTER_MODE` | `demo` \| `production` data separation | `demo` |
| `APPOINTMENT_CONFIRMATION_SOURCE`, `DIAGNOSTIC_CONFIRMATION_SOURCE` | Real schedule source; `none` keeps bookings `REQUESTED` | `none` |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | API rate limiter | `60000`, `120` |
| `PORT`, `API_PUBLIC_URL`, `WEB_PUBLIC_URL`, `CORS_ORIGINS` | Server + CORS | `4000`, localhost URLs, `http://localhost:3000,http://localhost:8081` |

## 2. MEDASTER REST surface (`/api/v1`)

Assembled in `apps/api/src/routes.ts`. All paths below are relative to `/api/v1`.
Auth column: **Public** (no token), **Auth** (`requireAuth` / `optionalAuth`),
**Role/Perm** (role or permission gate).

### Platform & stream

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/platform/status` | Platform mode + integration/provider status matrix | Public |
| GET | `/platform/health` | Liveness/readiness probe | Public |
| GET | `/stream` | Server-Sent Events realtime stream | Public |
| GET | `/stream/status` | Current SSE subscriber count | Public |

### Auth & users

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| POST | `/auth/register` | Create account (email/phone) | Public (authLimiter) |
| POST | `/auth/login` | Password login, issues JWT + session | Public (authLimiter) |
| POST | `/auth/otp/request` | Request an OTP | Public (authLimiter) |
| POST | `/auth/otp/verify` | Verify OTP | Public (authLimiter) |
| POST | `/auth/password/reset/request` | Start password reset (no account-enumeration) | Public (authLimiter) |
| POST | `/auth/password/reset/confirm` | Confirm reset with code | Public (authLimiter) |
| GET | `/auth/me` | Current user + profile | Auth |
| POST | `/auth/logout` | Revoke current session | Auth |
| PATCH | `/users/me/profile` | Update own profile | Auth |
| GET | `/users/me/profile` | Read own profile | Auth |
| DELETE | `/users/me` | Erase account (DPDP-style anonymisation) | Auth |

### Emergency SOS (Module 1)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/emergency/profile` | Emergency profile + contacts | Auth |
| PUT | `/emergency/profile` | Upsert emergency profile | Auth |
| PATCH | `/emergency/profile/enabled` | Enable/disable shake-SOS feature | Auth |
| POST | `/emergency/trigger` | Trigger an SOS event | Auth (emergencyLimiter) |
| POST | `/emergency/events/:id/cancel` | Cancel a triggered event | Auth |
| GET | `/emergency/events` | Emergency event history | Auth |
| GET | `/emergency/config` | Emergency config/limits | Auth |

### Blood Bridge (Module 4)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/bloodbank/search` | Blood availability search | Public |
| GET | `/bloodbank/nearby-hospitals` | Nearby hospitals for a group | Public |
| GET | `/bloodbank/banks` | Blood bank directory | Public |
| POST | `/bloodbank/banks` | Create a blood bank | Role (BLOOD_BANK_ADMIN/PLATFORM_ADMIN) |
| PUT | `/bloodbank/banks/:bankId/inventory` | Update inventory | Role / Perm |
| POST | `/bloodbank/requests` | Create a blood request | Auth |
| GET | `/bloodbank/requests/mine` | Own blood requests | Auth |
| GET | `/bloodbank/requests` | Incoming requests (bank admin) | Auth |
| PATCH | `/bloodbank/requests/:id/status` | Update request status | Auth (owner may cancel) |
| POST | `/bloodbank/donors` | Register as donor | Auth |
| GET | `/bloodbank/donors` | Donor directory (phone masked) | Public |
| GET | `/bloodbank/config` | Blood module config | Auth |

### Hospitals & beds (Module 3)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| POST | `/hospitals` | Create hospital | Role (HOSPITAL_ADMIN/PLATFORM_ADMIN) |
| GET | `/hospitals/search` | Nearby/among hospitals | Public |
| GET | `/hospitals/:id` | Hospital detail | Public |
| GET | `/hospitals/:id/beds` | Bed availability by ward/category | Public |
| POST | `/hospitals/:id/wards` | Add a ward | Role / Perm |
| POST | `/hospitals/:id/beds` | Add a bed | Role / Perm |
| PATCH | `/hospitals/:id/beds/:bedId` | Correct a bed state | Role / Perm |
| GET | `/hospitals/:id/beds/history` | Bed state history | Role / Perm |
| POST | `/hospitals/:id/integrations` | Configure HIS/integration | Role / Perm |
| POST | `/hospitals/:id/cameras` | Configure a CCTV camera | Role / Perm |
| GET | `/hospitals/:id/staff` | List staff | Role / Perm |
| POST | `/hospitals/:id/staff` | Add staff | Role / Perm |
| DELETE | `/hospitals/:id/staff/:staffId` | Remove staff | Role / Perm |
| POST | `/hospitals/integrations/his/webhook` | HIS ADT ingestion (HMAC) | System (shared secret) |
| POST | `/hospitals/integrations/cctv/ingest` | CCTV/vision detections | System (shared token) |

> Route order note: `/:id` and `/:id/staff` are declared before the static
> `/integrations/*` paths; Express matches the static paths which contain a literal
> segment, so ingestion endpoints are reached as written.

### MEDASTER AI (Module 2)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/ai/conversations` | List own conversations | Auth |
| POST | `/ai/conversations` | Create a conversation | Auth |
| GET | `/ai/conversations/:id/messages` | Conversation messages | Auth |
| DELETE | `/ai/conversations/:id` | Delete a conversation | Auth |
| POST | `/ai/messages` | Send a message (may attach a file) | Auth |
| POST | `/ai/prescription/explain` | Extract/explain a prescription | Auth |
| POST | `/ai/medicine/explain` | Explain a medicine (uses cache) | Auth |
| GET | `/ai/capabilities` | Boolean feature flags | Auth |

Attachments are bounded to ≤10 MB (`apps/api/src/modules/ai.ts`).

### Doctors & appointments (Module 5)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/doctors/search` | Doctor discovery (merges platform + OSM directory) | Public |
| GET | `/doctors/me` | Own doctor profile | Auth |
| PUT | `/doctors/me` | Update own doctor profile | Perm (MANAGE_DOCTOR_PROFILE) |
| PUT | `/doctors/:id/availability` | Set availability slots | Perm |
| GET | `/doctors/:id` | Doctor detail | Public |
| POST | `/appointments` | Request an appointment | Perm (BOOK_APPOINTMENT) |
| GET | `/appointments` | Own appointments | Auth |
| GET | `/appointments/incoming` | Incoming appointments (doctor) | Auth |
| PATCH | `/appointments/:id/status` | Update status | Auth |
| POST | `/appointments/:id/confirm` | Confirm (only if confirmation source ≠ `none`) | Auth |

### Diagnostics (Module 6)

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/diagnostics/search` | Compare labs/prices for a test | Public |
| GET | `/diagnostics/tests` | Test catalog | Public |
| GET | `/diagnostics/labs/:id` | Lab detail (tests, prices) | Public |
| POST | `/diagnostics/labs` | Create a lab | Perm (MANAGE_DIAGNOSTIC_LAB) |
| PUT | `/diagnostics/labs/:id` | Update a lab | Perm |
| POST | `/diagnostics/tests` | Add a test | Perm |
| PUT | `/diagnostics/prices` | Upsert a test price | Perm |
| POST | `/diagnostics/bookings` | Create a booking | Perm (BOOK_DIAGNOSTIC) |
| GET | `/diagnostics/bookings` | Own bookings | Auth |
| GET | `/diagnostics/bookings/incoming` | Incoming bookings (lab) | Auth |
| PATCH | `/diagnostics/bookings/:id/status` | Update booking status | Auth |
| POST | `/diagnostics/bookings/:id/report` | Upload/replace a report | Auth |
| GET | `/diagnostics/bookings/:id/report` | Read a report | Auth |

Prices older than `PRICE_STALE_MS` (90 days) are not shown as VERIFIED; totals include
only on-record prices, never estimates (`apps/api/src/modules/diagnostics.ts`).

### Family, reminders, timeline, health ID

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/family` | Family members | Auth |
| POST | `/family/members` | Add a member | Auth |
| PUT | `/family/members/:id` | Update a member | Auth (owner) |
| DELETE | `/family/members/:id` | Remove a member | Auth (owner) |
| GET | `/family/reminders` | Medicine reminders | Auth |
| POST | `/family/reminders` | Create a reminder | Auth |
| PUT | `/family/reminders/:id` | Update a reminder | Auth (owner) |
| DELETE | `/family/reminders/:id` | Delete a reminder | Auth (owner) |
| GET | `/family/timeline` | Health timeline events | Auth |
| POST | `/family/timeline` | Add a timeline event | Auth |
| GET | `/family/consents` | Consent scopes | Auth |
| PUT | `/family/consents` | Update a consent | Auth |
| GET | `/health-id/me` | Own health ID | Auth |
| PUT | `/health-id/me` | Update health ID (fields, PIN) | Auth |
| GET | `/health-id/resolve/:token` | Resolve a health ID by public token | Public |

### Notifications, documents, locations

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/notifications` | Notification feed | Auth |
| PATCH | `/notifications/:id/read` | Mark one read | Auth |
| PATCH | `/notifications/read-all` | Mark all read | Auth |
| GET | `/documents/:key(*)` | Serve a stored document (ownership-checked) | Auth |
| GET | `/locations/search` | Place autocomplete | Auth |
| GET | `/locations/reverse` | Reverse geocode | Auth |
| GET | `/locations/nearby` | Nearby places | Auth |
| GET | `/locations/route` | Routing | Auth |

### Admin (platform analytics)

The whole router is gated by `requireAuth` + `requirePermission('VIEW_PLATFORM_ANALYTICS')`
(`apps/api/src/modules/admin.ts`).

| Method | Path | Purpose |
| --- | --- | --- |
| PATCH | `/admin/users/:id/role` | Change a user's role |
| PATCH | `/admin/hospitals/:id/verification` | Approve/reject a hospital |
| PATCH | `/admin/bloodbanks/:id/verification` | Approve/reject a blood bank (also sets inventory status) |
| PATCH | `/admin/donors/:id/verification` | Verify/reject a donor (requires consent+availability+verified phone) |
| GET | `/admin/overview` | KPI overview |
| GET | `/admin/users` | User list |
| GET | `/admin/emergency-events` | Emergency events |
| GET | `/admin/blood-requests` | Blood requests |
| GET | `/admin/hospitals` | Hospitals |
| GET | `/admin/audit-logs` | Audit log |
| GET | `/admin/integration-health` | Integration health |
| GET | `/admin/bloodbanks` | Blood banks |
| GET | `/admin/donors` | Donors |
| GET | `/admin/blood-inventory` | Blood inventory |
| GET | `/admin/sms-logs` | SMS log |
| GET | `/admin/ai-logs` | AI request log |
| GET | `/admin/bed-monitoring` | Bed monitoring |
| GET | `/admin/system-config` | Read system settings |
| PUT | `/admin/system-config` | Update system settings (MANAGE_PLATFORMS_SETTINGS) |
| GET | `/admin/export` | CSV export (≤5000 rows per resource) |

Every admin mutation writes an append-only `AuditLog` row. The `/admin/export`
endpoint is capped at 5000 rows per resource (see DEPLOYMENT.md).

## 3. The shared client

`packages/api-client/src/index.ts` exposes `MedasterClient` / `createMedasterClient`
with a typed method per endpoint (grouped by module) plus `subscribeStream` via
`EventSource`. Errors are normalised to `MedasterApiError { code, status, details }`,
and an `onUnauthorized` hook lets the apps react to `401`s (e.g. clear the session).
