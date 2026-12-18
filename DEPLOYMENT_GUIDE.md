# MEDASTER — DEPLOYMENT_GUIDE.md

How to install, configure, run and deploy MEDASTER. Commands are taken verbatim from the
`package.json` files at the repo root, `apps/api`, `apps/web` and `apps/mobile`.

## 1. Prerequisites

- **Node.js ≥ 20** and npm (the root `package.json` sets `engines.node >= 20`). The
  monorepo uses **npm workspaces** (`apps/*`, `packages/*`).
- **PostgreSQL + PostGIS** for a production database. SQLite needs nothing extra (dev).
- **Redis** (optional) for BullMQ/background jobs and multi-instance realtime; without it
  MEDASTER uses an in-process queue.
- **Expo tooling** / Android Studio or a device for the mobile app.
- A browser with the Web Speech API for the voice assistant (Chrome/Edge on desktop).

## 2. Environment setup

```bash
cp .env.example .env
```

Edit `.env` (the canonical file; `apps/api/src/env.ts` loads the root `.env` first, then
`apps/api/.env`, then the working directory). Never commit `.env`. See the full checklist
in §8.

## 3. Install

```bash
npm install
```

This installs all workspaces. `apps/api/package.json` marks `bullmq` and `ioredis` as
`optionalDependencies`; `package.json` `allowScripts` pre-approves Prisma/esbuild install
scripts.

## 4. Database

### 4.1 Scripts (exact)

From the repo root (`npm run <script> -w @medaster/api` under the hood):

| Root script | Runs | Targets |
| --- | --- | --- |
| `npm run db:generate` | `prisma generate` | **PostgreSQL** schema (`prisma/postgres/schema.prisma`) |
| `npm run db:push` | `prisma db push --skip-generate` then `prisma generate` | **PostgreSQL** schema |
| `npm run db:migrate` | `prisma migrate dev` | **PostgreSQL** schema |
| `npm run db:generate:postgres` | `prisma generate` | PostgreSQL schema |
| `npm run db:migrate:postgres` | `prisma migrate deploy` | PostgreSQL schema |
| `npm run db:seed` | `tsx prisma/seed.ts` | whichever `DATABASE_URL` points at |
| `npm run db:setup` | `db:push` then `db:seed` | PostgreSQL schema |

> **Important, verifiable nuance:** every generic `db:*` script passes
> `--schema prisma/postgres/schema.prisma`, so they run against the **PostgreSQL** schema
> and require a PostgreSQL `DATABASE_URL`. The SQLite schema
> (`apps/api/prisma/schema.prisma`, provider `sqlite`) is the zero-setup development
> schema but no root npm script selects it.

### 4.2 PostgreSQL (production / recommended)

Set `DATABASE_URL=postgresql://user:pass@host:5432/medaster?schema=public`, then:

```bash
npm run db:generate:postgres     # generate Prisma client from the postgres schema
npm run db:migrate:postgres      # apply SQL migrations (incl. PostGIS) — prisma migrate deploy
npm run db:seed                  # optional: clearly-labelled demo data
```

The `db:migrate:postgres` deploy applies `0001_initial`, `0002_postgis` (adds the PostGIS
extension and hospital/blood-bank GiST indexes) and `0003_doctors_diagnostics_family`.
**Do not use `db:push` in production.** There is no automated data migration from SQLite
to PostgreSQL.

### 4.3 SQLite (zero-setup development)

Point `DATABASE_URL` at a file (the example uses `file:./dev.db`) and target the SQLite
schema directly, e.g. from `apps/api`:

```bash
npx prisma db push --schema prisma/schema.prisma
npx prisma db seed          # or:  npx tsx prisma/seed.ts
```

(The SQLite URL is resolved relative to the schema file directory — see the note in
`.env.example`.) If you run the root `db:*` scripts with a `file:` URL they will fail,
because they select the PostgreSQL schema — this is expected.

## 5. Run (development)

```bash
npm run dev            # api on :4000 and web on :3000, both watch mode
# or individually:
npm run dev:api        # express via tsx watch
npm run dev:web        # next dev -p 3000
npm run dev:mobile     # expo start
```

The API verifies database connectivity at boot with `SELECT 1`; if it fails it exits with
code 1 and a hint to run `npm run db:setup`. It logs the configured providers and prints a
DEMO MODE warning about SMS.

## 6. Build & run (production)

```bash
npm run build          # api (tsup) then web (next build)
npm start              # api (node dist/index.js) + web (next start -p 3000)
# individually:
npm run start:api
npm run start:web
```

API build: `tsup` → `apps/api/dist/index.js` (ESM, target `node20`; workspace packages
`@medaster/shared-types`/`@medaster/validation` are bundled, `@prisma/client`/`bullmq`/
`ioredis` are external). Web: Next.js 14 App Router, 26 routes (static + a few dynamic).

### Web / Next.js deployment

- Set `NEXT_PUBLIC_*` values (maps key, contact email, social links) in the hosting
  environment; these are public and baked at build time.
- Point the web app at the API with the API base URL used by `apps/web/src/lib/api.ts`
  (the API client `baseUrl`); set API `WEB_PUBLIC_URL` and `CORS_ORIGINS` to the deployed
  web origin.
- `next build` then `next start -p 3000` (or a managed Next.js host). The app is a PWA
  (installable).

### Mobile (Expo / React Native)

Real scripts from `apps/mobile/package.json`:

| Script | Command | Use |
| --- | --- | --- |
| `npm run start -w @medaster/mobile` (root: `npm run dev:mobile`) | `expo start` | start the Metro/dev server |
| `android` | `expo start --android` | run on an Android emulator/device |
| `ios` | `expo start --ios` | run on an iOS simulator/device |
| `typecheck` | `tsc --noEmit` | type check |

There is **no `build` script** in `apps/mobile/package.json`; production Android binaries
are produced with the Expo toolchain (EAS build / `expo prebuild` + Gradle) outside these
scripts. Relevant `app.json` facts:

- `name: "MEDASTER"`, `slug: "meda"`, `scheme: "meda"`, `version: "1.0.0"`,
  `newArchEnabled: true`, `orientation: "portrait"`.
- Android: `package: "app.meda.mobile"`, permissions include `ACCESS_FINE_LOCATION`,
  `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_LOCATION`, `ACTIVITY_RECOGNITION`, `CAMERA`, `POST_NOTIFICATIONS`,
  `VIBRATE`, `CALL_PHONE`.
- iOS: `bundleIdentifier: "app.meda.mobile"`, usage strings for location/camera/photos/
  motion, `UIBackgroundModes: ["location","fetch"]`.
- Plugins: `expo-router`, `expo-location`, `expo-image-picker`, `expo-font`.
- `extra.apiUrl: "http://localhost:4000"` (override with `EXPO_PUBLIC_API_URL`).

Set `EXPO_PUBLIC_API_URL` to the reachable API. **Android Emulator uses
`http://10.0.2.2:4000`**; physical devices need the host LAN IP or an HTTPS tunnel.

## 7. Smoke checks

```bash
npm run smoke                              # expects an API already listening on :4000
API_SMOKE_BASE_URL=https://api.example.com npm run smoke   # against a deployed API
```

`apps/api/scripts/smoke.ts` exercises the running API.

## 8. Environment variable checklist

| Var | Required in prod | Notes |
| --- | --- | --- |
| `NODE_ENV` | ✅ `production` | |
| `PORT` | | default `4000` |
| `API_PUBLIC_URL`, `WEB_PUBLIC_URL` | ✅ | public URLs |
| `CORS_ORIGINS` | ✅ | comma-separated web origins |
| `DATABASE_URL` | ✅ | PostgreSQL URL in prod |
| `JWT_SECRET` | ✅ | long random string; replace the dev default |
| `JWT_EXPIRES_IN`, `OTP_TTL_SECONDS` | | `7d`, `300` |
| `REDIS_URL` | recommended | empty → in-process queue |
| `MEDASTER_MODE` | ✅ | set `production` to hide demo/unverified data |
| `LOCATION_PROVIDER`, `LOCATION_API_KEY` | for maps | `geoapify`/`google`/`none` |
| `NEXT_PUBLIC_MAPS_PROVIDER`, `NEXT_PUBLIC_MAPS_API_KEY` | for web maps | browser-exposed; use a restricted key |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_VISION_MODEL` | for AI | mock/offline if unset |
| `SMS_PROVIDER` + provider fields (`SMS_API_KEY`, `SMS_API_SECRET`, `SMS_SENDER_ID`, `TWILIO_*`, `MSG91_*`) | for real SOS/OTP | console = `SIMULATED` |
| `EXPO_ACCESS_TOKEN`, `PUSH_NOTIFICATION_CONFIG` | for push | console = `SIMULATED` |
| `STORAGE_DRIVER`, `STORAGE_LOCAL_DIR`, `S3_*`, `OBJECT_STORAGE_CONFIG` | for documents | only `local` implemented |
| `APPOINTMENT_CONFIRMATION_SOURCE`, `DIAGNOSTIC_CONFIRMATION_SOURCE` | | `none` keeps bookings `REQUESTED` |
| `HIS_WEBHOOK_SECRET`, `CCTV_INGEST_TOKEN`, `VISION_SERVICE_URL` | optional | Phase 8 integrations |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | | `60000`, `120` |

Production release requirements from the existing `DEPLOYMENT.md`: unique high-entropy
`JWT_SECRET`, configured SMS sender before enabling real SOS, restricted browser maps key,
verified facility agreements, durable encrypted document storage, and physical-device tests.

## 9. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| API exits 1 at boot with a database hint | `SELECT 1` connectivity check failed | run the DB setup (`db:setup` for PostgreSQL) and verify `DATABASE_URL` |
| `db:push`/`db:setup` errors on the datasource | scripts target the PostgreSQL schema but `DATABASE_URL` is `file:…` | set a PostgreSQL `DATABASE_URL` and use `db:setup`, or push the SQLite schema directly (§4.3) |
| SMS warnings in logs / alerts not sent | `MEDASTER_MODE=demo` or `SMS_PROVIDER=console` | configure a real SMS provider and provider mode |
| `STORAGE_DRIVER=s3` crashes on startup | S3 not implemented | use `STORAGE_DRIVER=local` |
| Mobile can't reach the API | emulator/device cannot use `localhost` | set `EXPO_PUBLIC_API_URL` (`http://10.0.2.2:4000` on Android Emulator) |
| Voice input unavailable | browser lacks Web Speech API | use a supported browser or type commands |
| Prisma client type errors | client not generated / schema mismatch | re-run `npm run db:generate` (PostgreSQL schema) |
| Type errors after pull | stale build/type artifacts | `npm run typecheck` and fix reported files |

## 10. Verification commands (reference)

```bash
npm run typecheck     # mobile, api, web tsc --noEmit
npm test              # vitest (apps/api)
npm run build         # tsup (api) + next build (web)
npm run smoke         # against a running API
```

Actual results for this repository are recorded in [TEST_REPORT.md](./TEST_REPORT.md).
