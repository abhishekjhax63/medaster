# MEDASTER — TEST_REPORT.md

Truthful verification report. Automated checks were executed from the repository root on
the current working tree; manual end-to-end scenarios were **not** executed and are marked
as such.

- Repository: `/Users/abhishekkumarjha/MEDASTER.IN`
- Environment: macOS, Node.js (workspace `engines.node >= 20`), npm workspaces
- Date of run: 2026-12-18

## 1. Automated checks — executed

The three required commands were run from the repo root and their real output recorded below.

| Command | Result | Exit code |
| --- | --- | --- |
| `npm run typecheck` | **PASS** | 0 |
| `npm test` | **PASS** (23 tests, 2 files) | 0 |
| `npm run build` | **PASS** (api + web) | 0 |

### 1.1 `npm run typecheck` — PASS

Runs `tsc --noEmit` in each workspace (`mobile`, `api`, `web`):

```
> medaster@1.0.0 typecheck
> npm run typecheck -w @medaster/mobile && npm run typecheck -w @medaster/api && npm run typecheck -w @medaster/web

> @medaster/mobile@1.0.0 typecheck
> tsc --noEmit

> @medaster/api@1.0.0 typecheck
> tsc --noEmit

> @medaster/web@1.0.0 typecheck
> tsc --noEmit
```

All three workspaces type-check cleanly (no errors printed, exit code 0).

### 1.2 `npm test` — PASS

Runs `vitest run` in `@medaster/api`:

```
> @medaster/api@1.0.0 test
> vitest run

 RUN  v2.1.9 /Users/abhishekkumarjha/MEDASTER.IN/apps/api

 ✓ tests/honesty.test.ts (11 tests) 5ms
 ✓ tests/safety.test.ts (12 tests) 4ms

 Test Files  2 passed (2)
      Tests  23 passed (23)
   Start at  11:43:27
   Duration  440ms
```

23 tests across 2 files pass.

### 1.3 `npm run build` — PASS

Runs the API build (`tsup`) then the web build (`next build`):

```
> @medaster/api@1.0.0 build
> tsup

CLI Building entry: src/index.ts
CLI Target: node20
CLI Cleaning output folder
ESM Build start
ESM dist/index.js     260.82 KB
ESM dist/index.js.map 528.74 KB
⚡️ Build success in 30ms

> @medaster/web@1.0.0 build
> next build

  ▲ Next.js 14.2.35
   Creating an optimized production build ...
 ✓ Compiled successfully
   Skipping linting
   Checking validity of types ...
 ✓ Generating static pages (26/26)
```

The web build emitted 26 routes; `First Load JS shared by all` = 87.4 kB. Both builds
succeeded (exit code 0).

## 2. Automated test coverage

Only two test files exist under `apps/api/tests/` (`Glob apps/api/tests/**/*.ts` →
`honesty.test.ts`, `safety.test.ts`). There are no web or mobile UI tests, and there are no
HTTP/integration tests (the suites exercise pure functions, providers and Zod schemas).

### 2.1 `apps/api/tests/honesty.test.ts` (11 tests)

Verifies the honesty/provenance and validation contracts:

- **Freshness ladder** (`freshnessFrom`): no/invalid timestamp → `UNKNOWN` (never "fresh");
  age classified `LIVE` / `RECENT` / `STALE` / `OUTDATED`.
- **Provenance envelope** (`buildProvenance`): always carries source, sourceUrl,
  verificationStatus, lastUpdatedAt, freshness, `isDemo`; demo records are flagged so the UI
  can label them.
- **Directory search validation**: `doctorSearchQuerySchema` coerces numeric query strings;
  `booleanQuerySchema` respects `"false"`/`"0"` (unlike naive coercion);
  `diagnosticSearchQuerySchema` parses `homeCollection: 'false'` to `false`.
- **Booking & price honesty**: `createAppointmentSchema` requires an offset-aware ISO
  timestamp; `createDiagnosticBookingSchema` rejects an empty `testIds` array;
  `upsertTestPriceSchema` rejects an implausibly large amount.
- **Emergency health ID validation**: `emergencyHealthIdSchema` accepts a 4–8 digit PIN and
  rejects shorter/non-numeric ones; `consentUpdateSchema` accepts only known scopes (e.g.
  rejects `SELL_DATA`).

### 2.2 `apps/api/tests/safety.test.ts` (12 tests)

Verifies the delivery-honesty, integration-disclosure and safety contracts:

- **Emergency delivery status** (`summarizeEmergencyDelivery`): console/`SIMULATED` runs stay
  `SIMULATED` (sent = 0); provider-accepted (`SENT`) becomes `DISPATCHED`; mixed results give
  `PARTIALLY_DELIVERED` only when a real provider accepted a message; all-`SIMULATED` +
  failed stays `FAILED`. `simulatedSmsResult()` = `{ provider: 'console', status: 'SIMULATED',
  providerMessageId: null }`.
- **Integration disclosure** (`getPlatformIntegrationStatuses`): with console SMS, push,
  local storage and mock AI, the statuses are `location CONNECTED`, `ai DEGRADED`,
  `sms DEGRADED`, `push NOT_CONNECTED`, `storage DEGRADED`, `redis NOT_CONNECTED` — none is
  falsely reported connected.
- **Safety & location helpers**: `detectEmergency('I have crushing chest pain')` = `true`
  and non-urgent text = `false`; `distanceMeters` sanity (≈ >110 km per degree of longitude
  at the equator); `stockStatusFromUnits` returns `CRITICAL`/`OUT_OF_STOCK` correctly.
- **Storage path safety**: `resolveStoragePath` accepts a normal key and rejects traversal,
  including sibling paths sharing the root prefix.
- **Push honesty** (`simulatedPushResult`): status is `SIMULATED`, never `SENT`/`DELIVERED`,
  with a null provider message id.
- **Password reset validation**: accepts a valid reset request; rejects a short password and
  a malformed code.

## 3. Manual end-to-end scenarios — NOT EXECUTED

The following scenarios require a running API + web (and, for A, a mobile device/emulator)
with a seeded database. They were **not executed** in this run; each is marked
**Not executed**. The "Expected behaviour" column is derived from the code, not from a
manual pass.

| # | Scenario | Status | Expected behaviour (from code) | Key code |
| --- | --- | --- | --- | --- |
| A | Shake SOS / manual SOS | **Not executed** | Foreground accelerometer detection opens the countdown → manual trigger creates an `EmergencyEvent`, notifies contacts (SIMULATED in demo/console), duplicate alerts suppressed within 60 s | `modules/emergency.ts`, `apps/mobile/src/lib/shake.ts`, `ShakeWatcher.tsx` |
| B | Blood search + request | **Not executed** | Search returns labelled availability with `notice`; a request is created and tracked; owner may cancel; production hides demo/unverified banks | `modules/bloodbank.ts` |
| C | Hospital bed honesty fallback | **Not executed** | Without a connected HIS, hospitals show "bed availability not verified" instead of a fabricated count; live counts only when `hasLiveBedIntegration` + `status CONNECTED` | `modules/hospitals.ts`, `VoiceAssistant.tsx` |
| D | Doctor search | **Not executed** | Merges platform + OSM directory results, marks unverified registrations, shows note that listings are public data to confirm with the clinic | `modules/doctors.ts` |
| E | Diagnostic price comparison | **Not executed** | Side-by-side lab prices shown only when a source exists; verified vs unverified labelled; stale (>90 days) prices not shown as verified; totals count only on-record prices | `modules/diagnostics.ts` |
| F | Family / health ID | **Not executed** | Family members and reminders are owner-scoped; health-ID public token resolves only user-approved fields; PIN required | `modules/family.ts` |
| G | Voice assistant (multilingual) | **Not executed** | EN/HI/Hinglish commands route to real endpoints (`blood_search`, `hospital_search`, `doctor_search`, `diagnostic_search`, `navigate`, `explain_medicine`, `emergency`, `ai_chat`); unmatched → MEDASTER AI; no fabricated answers | `apps/web/src/lib/voiceIntents.ts`, `VoiceAssistant.tsx` |
| H | Low-connectivity / graceful degradation | **Not executed** | Providers degrade to honest states (`NOT_CONNECTED`/`DEGRADED`/`SIMULATED`); mock AI answers offline; console SMS/push record `SIMULATED` | `providers/*`, `lib/integrationStatus.ts` |
| I | Unauthenticated redirect | **Not executed** | Protected routes require a valid session; `requireAuth` rejects missing/revoked/expired sessions; the web app redirects unauthenticated users away from `/dashboard/*` | `middleware/auth.ts`, web auth |

### How to run these scenarios

1. `cp .env.example .env`, configure a database, run the DB setup and seed
   (`npm run db:setup` for PostgreSQL, or push the SQLite schema — see DEPLOYMENT_GUIDE.md).
2. `npm run dev` (web :3000, api :4000); for A, `npm run dev:mobile` with
   `EXPO_PUBLIC_API_URL` set for the device/emulator.
3. Sign in with a demo account (password `MedaDemo@123`) from
   `apps/api/prisma/seed.ts` and walk scenarios A–I.

## 4. Not executed / not automated

- **Manual E2E** (A–I above): not executed.
- **Smoke** (`npm run smoke`): not executed (requires a running API).
- **Lint**: `npm run lint` delegates to the web app's `next lint` (the API/mobile have no
  lint config); not executed. The web `next build` reported "Skipping linting".
- **UI/component tests**, **HTTP integration tests**: none exist in the repository.
- **`npm run db:setup` / `db:seed`**: not executed in this run.
- **Database migrations** (`db:migrate:postgres`): not executed in this run.

## 5. Summary

- `npm run typecheck` → **PASS**
- `npm test` → **PASS** (23 tests, 2 files)
- `npm run build` → **PASS** (API `tsup` + Web `next build`, 26 routes)
- Manual end-to-end scenarios A–I → **Not executed**
- No command failed during this run.
