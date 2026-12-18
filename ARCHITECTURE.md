# MEDASTER — ARCHITECTURE.md

End-to-end architecture of the MEDASTER monorepo: how the apps, shared packages,
API, providers and realtime stream fit together.

> MEDASTER is an assistance platform, **not** an emergency dispatch service. Every
> external capability sits behind a provider adapter and reports honestly when it is
> not configured. See [MIGRATION_PLAN.md](./MIGRATION_PLAN.md) for how the two source
> projects were converged and [FEATURE_AUDIT.md](./FEATURE_AUDIT.md) for per-feature status.

## 1. Monorepo layout

npm workspaces (`package.json` → `workspaces: ["apps/*", "packages/*"]`), Node.js `>=20`.

| Path | Package | Role | Key entry points |
| --- | --- | --- | --- |
| `apps/web` | `@medaster/web` | Next.js 14 App Router web app + installable PWA (marketing site + dashboards) | `apps/web/src/app/**`, `apps/web/src/components/**` |
| `apps/mobile` | `@medaster/mobile` | Expo Router React Native app (iOS/Android) with native sensor support | `apps/mobile/app/**`, `apps/mobile/src/**` |
| `apps/api` | `@medaster/api` | Express + Prisma REST/SSE API, provider adapters, seed data, tests | `apps/api/src/index.ts` |
| `packages/api-client` | `@medaster/api-client` | Shared typed HTTP client (`MedasterClient`) | `packages/api-client/src/index.ts` |
| `packages/shared-types` | `@medaster/shared-types` | Entities, roles, statuses, enums, contracts | `packages/shared-types/src/{enums,entities,api}.ts` |
| `packages/validation` | `@medaster/validation` | Shared Zod request schemas | `packages/validation/src/index.ts` |
| `packages/design-system` | `@medaster/design-system` | Design tokens + UI primitives (web) | `packages/design-system/src/{tokens,index}.ts` |
| `_source_projects` | — | Original MEDA / MEDIPAL projects, preserved unmodified | — |

The two front-ends and the API all depend on the same shared packages, so an entity
shape, an enum, a validation rule or a colour token is defined once.

## 2. Runtime topology

```
        ┌──────────────┐        ┌──────────────┐
        │  Web (PWA)   │        │  Mobile      │
        │ Next.js :3000│        │ Expo/RN      │
        └──────┬───────┘        └──────┬───────┘
               │  @medaster/api-client │  (Bearer JWT)
               └───────────┬───────────┘
                           ▼
                 ┌─────────────────────┐
                 │  API (Express) :4000 │
                 │  /api/v1/*  REST     │
                 │  /api/v1/stream SSE  │
                 └───────┬─────────────┘
             ┌───────────┼────────────┐
             ▼           ▼            ▼
        ┌─────────┐ ┌──────────┐ ┌───────────────┐
        │ Prisma  │ │ Providers│ │ EventHub      │
        │ SQLite/ │ │ AI/SMS/  │ │ (in-process   │
        │ Postgres│ │ push/... │ │ pub/sub → SSE)│
        └─────────┘ └──────────┘ └───────────────┘
```

- **Clients** call the API through `@medaster/api-client`, which attaches the JWT
  (`getToken`) and normalises errors into `MedasterApiError` (`code`, `status`, `details`).
- **API** is the only component that talks to providers or the database. Provider
  keys are read server-side from `apps/api/src/env.ts` and never shipped to clients.
- **Realtime** uses SSE over one long-lived connection per client, fanned out by an
  in-process `EventHub` (`apps/api/src/lib/events.ts`).

## 3. Request lifecycle

Boot (`apps/api/src/index.ts`): build the app (`app.ts`), verify database
connectivity with `prisma.$queryRaw\`SELECT 1\`` (exit code 1 with a
"run `npm run db:setup`" hint on failure), register emergency background jobs,
start the queue, then `listen`. It logs the configured providers and prints a DEMO
MODE warning about SMS. SIGINT/SIGTERM trigger a graceful shutdown.

Per request (`apps/api/src/app.ts`), middleware runs in this order:

1. `helmet()` (CSP disabled) and CORS from `env.corsOrigins` (credentials enabled).
2. `express.json({ limit: '10mb' })` — bounds upload payloads.
3. Request logger.
4. `GET /` → service identity (`name`, `version`, `mode`, docs pointer).
5. `GET/POST /api/v1/stream` — mounted **outside** the rate limiter so an SSE
   connection is not throttled.
6. `/api/v1/*` → `apiLimiter` → `optionalAuth` → `apiRouter`.
7. `notFoundHandler`, then the central `errorHandler`.

Inside a module router the request flows through authorization and validation
before touching the database:

```
apiLimiter → optionalAuth → module router
   → requireAuth           (valid JWT + live, non-revoked UserSession + active user)
   → requireRole(...)      (role gate)
   → requirePermission(p)  (PERMISSIONS matrix)
   → Zod schema.safeParse  (@medaster/validation)
   → Prisma query / provider call
   → audit() for privileged mutations
   → eventHub.publish() for realtime side-effects
```

Auth primitives live in `apps/api/src/middleware/auth.ts`; rate limiters in
`apps/api/src/middleware/rateLimit.ts` (`apiLimiter` env-driven, `authLimiter`
15 min / 20 keyed by ip+identifier, `emergencyLimiter` 60 s / 10).

## 4. Provider-adapter pattern & honesty contract

Every external capability is wrapped in a provider with a common interface and a
small factory that selects an implementation from an env var. There is no code path
that fabricates a result when a provider is missing.

| Adapter | File | Implementations | Env selector |
| --- | --- | --- | --- |
| AI | `apps/api/src/providers/ai.ts` | `MockAiProvider`, `OpenAiProvider`, `GeminiProvider` | `AI_PROVIDER` (`openai` \| `gemini` \| `mock`) |
| SMS | `apps/api/src/providers/sms.ts` | `ConsoleSmsProvider`, `TwilioSmsProvider`, `Msg91SmsProvider`, `Fast2SmsProvider` | `SMS_PROVIDER` (`twilio` \| `msg91` \| `fast2sms` \| `console`) |
| Push | `apps/api/src/providers/push.ts` | `ConsolePushProvider`, `ExpoPushProvider` | `EXPO_ACCESS_TOKEN` presence |
| Storage | `apps/api/src/providers/storage.ts` | `LocalStorageDriver` (S3 throws at startup) | `STORAGE_DRIVER` (`local` \| `s3`) |
| Location | `apps/api/src/providers/location.ts` | `GeoapifyProvider`, `GoogleProvider`, `OsmProvider` (keyless), `NullProvider` | `LOCATION_PROVIDER` (`geoapify` \| `google` \| `osm` \| `none`) |

Honesty rules enforced in code:

- **Never fabricate.** The mock AI provider answers offline and says so; the console
  SMS/push providers only log metadata and mark results `SIMULATED`.
- **Never overclaim delivery.** SMS/push status is one of `SENT` / `SIMULATED` /
  `FAILED` — a message is never reported `DELIVERED` without a provider receipt
  (`apps/api/providers/sms.ts`, `push.ts`; verified by `tests/safety.test.ts`).
- **Report integration state.** `getPlatformIntegrationStatuses()`
  (`apps/api/src/lib/integrationStatus.ts`) returns explicit `CONNECTED` /
  `DEGRADED` / `NOT_CONNECTED` values; `GET /api/v1/platform/status` exposes them.
- **Provenance on every record.** `buildProvenance()` (`apps/api/src/lib/provenance.ts`)
  attaches `source`, `sourceUrl`, `verificationStatus`, `lastUpdatedAt`, a
  `freshness` level (`LIVE` ≤15 min, `RECENT` ≤1 day, `STALE` ≤30 days, else
  `OUTDATED`, `UNKNOWN` when there is no timestamp) and an `isDemo` flag.
- **Demo vs production data.** `MEDASTER_MODE` (`demo` default) controls whether
  demo/unverified facilities are visible; non-demo search filters to verified,
  non-demo records only (`apps/api/src/modules/bloodbank.ts`, `hospitals.ts`).

## 5. Design-token single source of truth

`packages/design-system/src/tokens.ts` is the single definition of brand colour,
type, radius, shadow and spacing. It is consumed by three surfaces:

```
packages/design-system/src/tokens.ts
   ├─ tailwindColors / typography / radius / shadow ─► apps/web/tailwind.config.ts
   │        (web utility classes: bg-meda-primary, text-meda-ink, shadow-float …)
   ├─ packages/design-system/src/styles.css ─► CSS custom properties
   └─ mirrored literal values ─► apps/mobile/src/lib/theme.ts
            (React Native consumes plain values, not CSS)
```

Brand palette: champagne-gold primary `#A9822F`, accent `#E4CE8F`, deep-charcoal ink
`#1E2126`, warm-ivory surface `#FAF7F0`, lavender `#E6E2F2`; red `#C0392B` is reserved
for emergency actions only. Brand name/tagline are exported from the same file
(`brand.name = 'MEDASTER'`, `brand.tagline = 'Healthcare, Connected Intelligently.'`).

## 6. Realtime stream — `GET /api/v1/stream`

`apps/api/src/lib/events.ts` implements an in-process pub/sub hub. Events:
`connected`, `bed.updated`, `emergency.created`, `emergency.updated`,
`blood.request.updated`, `inventory.updated`, `notification.created`, `heartbeat`.

- `attachSseClient()` writes SSE headers, sends `retry: 5000`, and emits a heartbeat
  every 25 s to keep proxies from closing idle connections.
- `GET /api/v1/stream/status` returns the current subscriber count
  (`apps/api/src/modules/stream.ts`).
- The route is mounted outside the rate limiter (see §3).
- Clients subscribe through `MedasterClient.subscribeStream` (EventSource) in
  `packages/api-client/src/index.ts`.

Limitation (documented in code): the hub is in-process, so a multi-instance
deployment needs a shared broker (the comment notes swapping to Redis). Redis/BullMQ
is optional (`REDIS_URL`); with it empty the queue falls back in-process
(`apps/api/src/lib/queue.ts`).

## 7. Notification flow

1. A domain action creates a `Notification` row (via
   `apps/api/src/services/notificationService.ts`) and calls `eventHub.publish(...)`.
2. The SSE hub pushes the event to every open stream; the web/mobile notification
   feed and badges update live.
3. Persisted notifications are read through `GET /api/v1/notifications`
   (`apps/api/src/modules/notifications.ts`) and marked read via
   `PATCH /notifications/:id/read` / `PATCH /notifications/read-all`.
4. Outbound channels (SMS/push) are delivered **only** through the provider adapters
   in §4 and carry honest per-recipient statuses.

Emergency notifications additionally run through
`apps/api/src/services/emergencyDispatch.ts`, which uses
`summarizeEmergencyDelivery()` (`apps/api/src/lib/emergencyDelivery.ts`) to reduce
per-recipient statuses into an event status — all `SIMULATED` stays `SIMULATED`
(never "dispatched"), which is asserted in `tests/safety.test.ts`.

## 8. The six modules on shared infrastructure

All six modules use the same auth, database, design system, profile, notification
stream and voice assistant.

| Module | API module | Core models | Providers used | Web routes | Mobile screens |
| --- | --- | --- | --- | --- | --- |
| **1. Smart Shake SOS** | `modules/emergency.ts` | `EmergencyProfile`, `EmergencyContact`, `EmergencyEvent`, `EmergencyNotification` | SMS, push, location | `/dashboard/emergency` | `app/emergency/*` (setup, countdown, history), `ShakeWatcher.tsx` |
| **2. Meda AI Scanner** | `modules/ai.ts`, `modules/documents.ts` | `AiConversation`, `AiMessage`, `AiMessageAttachment`, `MedicalDocument`, `PrescriptionExtraction`, `MedicineCache` | AI, storage | `/dashboard/ai` | `(tabs)/ai.tsx` |
| **3. Smart Bed Finder** | `modules/hospitals.ts` | `Hospital`, `HospitalWard`, `HospitalBed`, `BedStatusHistory`, `HospitalIntegration`, `CctvCameraConfig` | Location (discovery), optional HIS/CCTV | `/dashboard/hospitals` | `(tabs)/hospitals.tsx` |
| **4. Smart Blood Bridge** | `modules/bloodbank.ts` | `BloodBank`, `BloodBankAdmin`, `BloodInventory`, `BloodDonor`, `BloodRequest` | Location, SMS | `/dashboard/bloodbank` | `(tabs)/bloodbank.tsx` |
| **5. Doctor Near You** | `modules/doctors.ts` | `Doctor`, `DoctorAvailability`, `Appointment` | Location (OSM directory) | `/dashboard/doctors`, `/dashboard/doctors/[id]` | — |
| **6. Smart Diagnostic Finder** | `modules/diagnostics.ts` | `DiagnosticLab`, `DiagnosticTest`, `ProviderTestPrice`, `DiagnosticPackage`, `DiagnosticBooking`, `DiagnosticBookingItem`, `DiagnosticReport`, `PriceSource` | — | `/dashboard/diagnostics`, `/dashboard/diagnostics/[id]` | — |
| Shared: **Family / Health ID** | `modules/family.ts` | `FamilyMember`, `MedicineReminder`, `HealthTimelineEvent`, `EmergencyHealthId`, `Consent` | — | `/dashboard/family` | `(tabs)/profile.tsx` |
| Shared: **Voice assistant** | client-side only | — | Web Speech API | `VoiceAssistant.tsx`, `lib/voiceIntents.ts` | — |

The API surface is assembled in `apps/api/src/routes.ts` under `/api/v1`: `platform`,
`auth`, `users`, `emergency`, `bloodbank`, `hospitals`, `ai`, `notifications`,
`admin`, `locations`, `documents`, `doctors`, `appointments`, `diagnostics`, `family`,
`health-id`.

### Voice assistant (unified intelligence)

`apps/web/src/lib/voiceIntents.ts` is a deterministic, rule-based router (no key, no
model). Speech is transcribed with the browser Web Speech API and matched to one of
eight intents — `emergency`, `blood_search`, `hospital_search`, `doctor_search`,
`diagnostic_search`, `navigate`, `explain_medicine`, `ai_chat`. The router only
decides **which real endpoint** to call; it never invents an answer
(`VoiceAssistant.tsx` runs each intent against `api.*`). Keyword sets cover English,
Hindi (Devanagari) and Hinglish. If nothing matches, the utterance falls through to
MEDASTER AI, which carries the safety rails in §4 and `providers/ai.ts`.

## 9. Cross-cutting concerns

- **Identity**: one JWT + DB-backed `UserSession` with revocation
  (`modules/auth.ts`, `middleware/auth.ts`). OTP and password reset reuse the SMS
  provider.
- **Authorization**: `PERMISSIONS` matrix in `packages/shared-types/src/enums.ts`,
  enforced server-side; ownership checks per module (see SECURITY_NOTES.md).
- **Validation**: all request bodies/queries validated with Zod from
  `@medaster/validation`.
- **Auditability**: privileged mutations write append-only `AuditLog` rows
  (`apps/api/src/lib/audit.ts`).
- **Providers/queue**: adapters in `apps/api/src/providers/*`; background jobs on an
  in-process queue by default, BullMQ/Redis when `REDIS_URL` is set
  (`apps/api/src/lib/queue.ts`).
