# MEDASTER — SECURITY_NOTES.md

The security, privacy and data-protection posture of MEDASTER, stated from what the code
actually does. It also lists honest limitations.

Primary sources: `apps/api/src/middleware/{auth,rateLimit}.ts`,
`apps/api/src/lib/{auth,audit}.ts`, `apps/api/src/modules/*`,
`apps/api/src/providers/*`, `apps/api/src/lib/storagePath.ts`, and
`packages/shared-types/src/enums.ts`.

> MEDASTER is an assistance platform, not a dispatch service, and not a stored-medical-
> record system of authority. The controls below reduce risk; they are not a compliance
> certification.

## 1. Authentication & session model

- **Passwords** are hashed with bcrypt (cost 10) — `hashPassword`/`comparePassword`
  in `apps/api/src/lib/auth.ts`. `passwordHash` is nullable and never returned to clients.
- **Access tokens** are JWTs signed with `JWT_SECRET` (`signAccessToken`), lifetime from
  `JWT_EXPIRES_IN` (default `7d`). The payload is `{ sub: userId, role, sid }` where `sid`
  is the session token id.
- **Sessions are DB-backed and revocable.** `UserSession` stores `tokenId` (unique),
  `expiresAt` and `revokedAt`. `requireAuth`
  (`apps/api/src/middleware/auth.ts`) verifies the JWT **and** loads the session, rejecting
  it if it is missing, revoked, or expired — so logout and account deletion invalidate
  tokens immediately even before the JWT `exp` passes.
- **Account state** is re-checked on every request: the user must exist, be `isActive` and
  not soft-deleted (`deletedAt`).
- **Token extraction** accepts `Authorization: Bearer <token>` or `?access_token=` (the
  latter supports SSE/EventSource, which cannot set headers).
- **OTP** codes are generated from a CSPRNG (`randomBytes`) and stored only as
  `sha256(identifier:code)` (`OtpCode.codeHash`), with `attempts` (max 5) and `expiresAt`
  (`OTP_TTL_SECONDS`, default 300 s).
- **Password reset** reuses the OTP flow and **does not reveal whether an account exists**:
  the request endpoint returns a success-shaped response regardless
  (`apps/api/src/modules/auth.ts`).
- A `X-Session-Expires-At` header is set when a session is issued.

## 2. Authorization (RBAC)

- The role set is `USER_ROLES` (`PATIENT`, `DONOR`, `DOCTOR`, `HOSPITAL_ADMIN`,
  `HOSPITAL_STAFF`, `BLOOD_BANK_ADMIN`, `DIAGNOSTIC_ADMIN`, `PLATFORM_ADMIN`).
- The **permission matrix** `PERMISSIONS` in `packages/shared-types/src/enums.ts` maps each
  permission (e.g. `CREATE_BLOOD_REQUEST`, `MANAGE_DOCTOR_PROFILE`, `BOOK_DIAGNOSTIC`,
  `MANAGE_DIAGNOSTIC_LAB`, `MANAGE_FAMILY`, `VIEW_PLATFORM_ANALYTICS`,
  `MANAGE_PLATFORMS_SETTINGS`, `VIEW_AUDIT_LOGS`) to the roles allowed to hold it.
- Enforcement is **server-side only**, via `requireRole(...roles)` and
  `requirePermission(permission)` middleware. Clients never make authorization decisions
  that the server trusts; the web/mobile apps merely hide UI.
- The entire admin router is gated once: `requireAuth` +
  `requirePermission('VIEW_PLATFORM_ANALYTICS')`
  (`apps/api/src/modules/admin.ts`); the `system-config` write additionally requires
  `MANAGE_PLATFORMS_SETTINGS`.
- Public (unauthenticated) endpoints are deliberately limited to discovery/read-only
  surfaces: `platform/*`, `stream`, hospital/blood search & directory, donor directory
  (phone masked), doctor search, diagnostics search/tests/labs, and
  `health-id/resolve/:token`.

## 3. Row-level / ownership checks

Beyond role gates, each module re-checks that the acting user owns or is authorised for the
specific row:

| Resource | Check | Location |
| --- | --- | --- |
| Stored documents | key must be namespaced `userId/`, or match an owned `MedicalDocument` / `AiMessageAttachment` | `modules/documents.ts` |
| Blood request cancel | only the requester may cancel | `modules/bloodbank.ts` |
| Hospital beds/staff/integrations | `assertHospitalAccess` (admin or staff membership) | `modules/hospitals.ts` |
| Diagnostic lab | `assertLabAccess` (owner or `PLATFORM_ADMIN`) | `modules/diagnostics.ts` |
| Family members/reminders | `assertMemberOwned` — rows are scoped by `ownerUserId`/`userId` | `modules/family.ts` |
| Doctor profile | `PUT /doctors/me` requires `MANAGE_DOCTOR_PROFILE`; availability tied to the doctor | `modules/doctors.ts` |
| Notifications / AI conversations | always filtered by `userId` | `modules/notifications.ts`, `modules/ai.ts` |

## 4. Secret handling

- All provider keys and secrets are read server-side from the environment
  (`apps/api/src/env.ts`) and are **never** included in any API response or client bundle.
- `helmet()` is enabled (CSP disabled by design, since the web app is a separate Next.js
  origin); CORS is restricted to `CORS_ORIGINS`.
- `STORAGE_DRIVER=s3` **fails startup** rather than silently degrading to local disk, so a
  misconfiguration cannot leak uploads to ephemeral storage.
- Sensitive at-rest fields — HIS `credentialsEnc` and CCTV `streamUrlEnc` — are encrypted
  with AES-256-GCM (`encryptSecret`/`decryptSecret` in `apps/api/src/lib/auth.ts`). The key
  is derived from `JWT_SECRET` (the code notes a dedicated key should be used in
  production). Encrypted values are never returned to clients.
- The default `JWT_SECRET` (`medaster-dev-secret-change-me`) is a development placeholder and
  must be replaced in production (see DEPLOYMENT_GUIDE.md).

## 5. Document access (no public URLs)

Uploaded prescriptions/documents are **not** publicly addressable and there are **no
pre-signed, expiring storage URLs**. A document is served only through
`GET /api/v1/documents/:key(*)`, which:

1. requires a valid session (`requireAuth`),
2. verifies ownership server-side (§3),
3. is served `Content-Disposition: inline` with `Cache-Control: private, max-age=300`,
4. is read through the storage driver; on any read failure it returns `404` (no
   information leak).

Storage keys are also defended against path traversal: `resolveStoragePath`
(`apps/api/src/lib/storagePath.ts`) refuses keys that escape the storage root, including
sibling directories that merely share the root prefix — asserted in `tests/safety.test.ts`.

## 6. Rate limiting

`apps/api/src/middleware/rateLimit.ts`:

| Limiter | Window | Max | Key | Applied to |
| --- | --- | --- | --- | --- |
| `apiLimiter` | `RATE_LIMIT_WINDOW_MS` (default 60 s) | `RATE_LIMIT_MAX` (default 120) | default (IP) | all of `/api/v1/*` except the SSE stream |
| `authLimiter` | 15 min | 20 | `ip:identifier` | register/login/OTP/password-reset |
| `emergencyLimiter` | 60 s | 10 | IP | `POST /emergency/trigger` |

The SSE stream is mounted **outside** `apiLimiter` so a single long-lived connection is not
throttled. The emergency module also suppresses duplicate alerts within a 60 s window in
addition to the limiter. (Note: the limiter uses the default in-memory store, i.e. per
instance — a shared store is needed for strict multi-instance limits.)

## 7. Input validation

- Every request body/query is validated with a Zod schema from `@medaster/validation`
  through `parseOrThrow`, which converts failures into a structured `400`. Examples:
  `registerSchema`, `loginSchema`, `otpVerifySchema`, `createAppointmentSchema`,
  `createDiagnosticBookingSchema`, `emergencyHealthIdSchema`, `consentUpdateSchema`,
  `listQuerySchema`.
- `express.json({ limit: '10mb' })` bounds payload size; AI attachments are additionally
  capped at ≤10 MB in the module.
- Validation is also a correctness/integrity gate: e.g. an appointment requires an
  offset-aware ISO timestamp, a diagnostic booking requires ≥1 test, a price must be
  plausible (the price schema rejects implausibly large amounts), and only known consent
  scopes are accepted (`tests/honesty.test.ts`).

## 8. Encryption & PII

- **In transit:** serve the API and web over HTTPS in production (see DEPLOYMENT_GUIDE.md).
- **At rest (application layer):** passwords (bcrypt), OTP codes (`sha256`), health-ID
  access PIN (`sha256`), and integration secrets / CCTV stream URLs (AES-256-GCM).
- **Data minimisation & masking:** `maskContact` masks emails/phones (`apps/api/src/lib/auth.ts`);
  public donor reads expose only consenting, available donors and **mask phone numbers**
  (`modules/bloodbank.ts`); non-demo reads exclude demo/unverified facilities.
- **No raw secrets or full identifiers are logged** — the audit layer strips to action/entity
  and the logger logs metadata, not credentials.

## 9. Audit logging

`apps/api/src/lib/audit.ts` writes an append-only `AuditLog` row capturing
`actorUserId`, `actorRole`, `action`, `entity`, `entityId`, `metadataJson`, `ipAddress` and
`userAgent`. Audit writes are best-effort: failures are swallowed and logged so they can
never break the request path. Privileged actions that log include user role changes,
hospital/blood-bank/donor verification, blood-bank verification cascading to inventory,
profile updates, account deletion, and reminder/member deletion. The admin console reads
this trail via `GET /admin/audit-logs`.

## 10. DPDP considerations (India)

- **Consent records:** the `Consent` model stores `scope` (from `CONSENT_SCOPES`),
  `granted`, `version`, `grantedAt`, `revokedAt`. Family access and sharing are modelled as
  explicit scopes.
- **Purpose limitation / data minimisation:** modules return only the fields they need;
  family members can be stored with `identityMasked`; public health-ID resolution exposes
  only user-approved fields.
- **Data-subject deletion:** `DELETE /users/me` (`apps/api/src/modules/users.ts`) revokes all
  sessions, sets `isActive: false` and `deletedAt`, and **nulls** `email`, `phone` and
  `passwordHash`, returning an explicit retention notice (emergency event logs are retained
  for the audit period). This is a soft, de-identified deletion, not a physical purge.
- **Access control & accountability:** RBAC, ownership checks and the append-only audit log
  support access-traceability. Health-ID access updates `lastAccessedAt`.
- **Honest caveats:** there is no automated retention scheduler, no field-level encryption
  at the database level, and no formal data-processing agreement tooling in this repo; these
  are operational prerequisites, not implemented features.

## 11. AI safety rails

- `MEDA_AI_SYSTEM_PROMPT` (`apps/api/src/providers/ai.ts`) instructs the assistant to
  **never diagnose or prescribe** and to redirect emergencies to the local emergency number
  (112/108).
- `detectEmergency(text)` flags red-flag phrasing; `buildSafetyMeta` attaches an
  `urgency` and a `disclaimer` to assistant messages, so the UI can render safety framing
  and a danger tone.
- Prescription/medicine output is presented as **general information / a draft, not a
  prescription**; `MedicineCache` records a source and expiry.
- The voice assistant router (`apps/web/src/lib/voiceIntents.ts`) only dispatches to real
  endpoints and never fabricates an answer; unmatched utterances fall through to MEDASTER AI
  (which carries the rails above).
- These guarantees are exercised by `apps/api/tests/safety.test.ts`
  (e.g. "recognizes emergency red flags").

## 12. Honesty / integrity guarantees

- **Provenance & freshness** on records (`buildProvenance`, `freshnessFrom`): source,
  verification status, last-updated, freshness level and an `isDemo` flag; a record with no
  timestamp is `UNKNOWN`, never "fresh".
- **Delivery honesty:** SMS/push are never reported `SENT`/`DELIVERED` when simulated; the
  console providers record `SIMULATED`, and `summarizeEmergencyDelivery` keeps an all-
  simulated run as `SIMULATED` (never "dispatched").
- **Integration disclosure:** `GET /platform/status` reports `CONNECTED`/`DEGRADED`/
  `NOT_CONNECTED` accurately (console SMS, push, local storage and mock AI are not shown as
  connected).
- **Demo separation:** `MEDASTER_MODE` gates demo/unverified data out of production reads;
  seeded facilities are `isDemo` and named `DEMO …`.

## 13. Known limitations (stated honestly)

- **No pre-signed/expiring document URLs** and **no S3** — only owner-checked local storage.
- **In-memory rate-limit store** — limits are per instance; multi-instance needs a shared
  store.
- **In-process SSE hub** — multi-instance realtime needs Redis (`REDIS_URL`).
- **PostGIS radius queries not wired** — spatial indexes exist; handlers still use bounding
  box (see DATABASE_SCHEMA.md §5).
- **No email OTP delivery** and **no delivery callbacks**, so `DELIVERED` is never claimed.
- **Background emergency dispatch is not guaranteed** — shake monitoring is foreground-only
  and bounded by the OS.
- **MEDIPAL's HMAC gateway was intentionally dropped** in favour of JWT + server-side RBAC
  (see MIGRATION_PLAN.md); no legacy HMAC path remains.
