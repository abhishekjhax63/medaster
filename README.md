# MEDASTER

**Healthcare, Connected Intelligently.**

MEDASTER is an AI-powered, multilingual healthcare and emergency-assistance
ecosystem: a Next.js web app (installable PWA), an Expo React Native mobile app,
a TypeScript/Express/Prisma API, and shared typed packages. It is built around six
unified modules:

1. **Smart Shake SOS** — sensor-based accident/impact detection with a cancellable
   countdown, emergency-contact notification and nearby emergency hospitals.
2. **Meda AI Scanner** — medicine, prescription and medical-report understanding.
3. **Smart Bed Finder** — hospital discovery with verified bed availability only.
4. **Smart Blood Bridge** — blood availability search, donor registry and requests.
5. **Doctor Near You** — doctor/specialty discovery and appointment requests.
6. **Smart Diagnostic Finder** — test discovery, multi-provider price comparison and booking.

Everything shares one authentication system, one database, one design system, one
profile, one notification stream and one multilingual voice assistant.

> MEDASTER is an assistance platform, **not** an emergency dispatch service. In a
> life-threatening emergency call your local emergency number (112 / 108) directly.
> Healthcare data is never fabricated: when a value is unverified the interface says so.

## Repository layout

| Path | Description |
| --- | --- |
| `apps/web` | Next.js App Router web app + PWA (marketing site and dashboards) |
| `apps/mobile` | Expo Router React Native app (iOS/Android), native sensor support |
| `apps/api` | Express + Prisma REST/SSE API, provider adapters, seed data, tests |
| `packages/api-client` | Shared typed HTTP client |
| `packages/shared-types` | API entities, contracts, roles and statuses |
| `packages/validation` | Shared Zod request validation |
| `packages/design-system` | Shared design tokens and UI primitives |
| `_source_projects` | Original source projects (MEDA, MEDIPAL), preserved unmodified |

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env
npm run db:setup     # push the Prisma schema and seed clearly-labelled demo data
npm run dev          # web on :3000, api on :4000
```

Run the mobile app separately:

```bash
npm run dev:mobile
```

Set `EXPO_PUBLIC_API_URL` for a device/emulator that cannot reach the host through
`localhost` (Android Emulator uses `http://10.0.2.2:4000`).

## Checks

```bash
npm run typecheck
npm test
npm run build
npm run smoke   # expects an API already listening on :4000
```

## Documentation

- [FEATURE_AUDIT.md](./FEATURE_AUDIT.md) — every discovered feature and its real status
- [MIGRATION_PLAN.md](./MIGRATION_PLAN.md) — how each source project was integrated
- [ARCHITECTURE.md](./ARCHITECTURE.md) — system architecture and data flow
- [API_INTEGRATION.md](./API_INTEGRATION.md) — provider adapters and configuration
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — the Prisma data model
- [SECURITY_NOTES.md](./SECURITY_NOTES.md) — security, privacy and data-protection posture
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — deploy and operate
- [TEST_REPORT.md](./TEST_REPORT.md) — verification results

## Configuration and honesty

Every external capability (maps, routing, AI, OCR, SMS, push, storage, blood and
diagnostic providers) sits behind a provider adapter. When a provider is not
configured, MEDASTER reports that capability as `not_configured` and refuses to
fabricate results instead of pretending it works. Demo data is labelled and kept
separate from production data via `MEDASTER_MODE`.
