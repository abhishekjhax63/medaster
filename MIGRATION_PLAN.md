# MEDASTER — MIGRATION_PLAN.md

How each source module is integrated into the unified MEDASTER product.

## Decision

**Do not merge two apps. Converge on one.**

MEDA is the closest match to the required architecture (Next.js + TypeScript +
Tailwind + Framer Motion + PWA, with an Express/Prisma API, an Expo mobile app,
shared typed packages, real RBAC, real audit logging, and a real bed/blood/emergency
schema). It becomes the **spine**.

MEDIPAL contributes the pieces MEDA lacks — the **diagnostic pricing/booking
engine**, the **blood freshness/sync architecture**, the **keyless OSM facility
directory**, and the **multilingual AI Doctor** — re-implemented against the
MEDASTER Prisma schema and the MEDASTER design system.

Nothing is merged by iframe or link. Every screen is rebuilt in the one design
system. Both source projects remain untouched under `_source_projects/` as backups.

### Chosen stack (per master prompt §15, subject to source compatibility)

| Layer | Choice | Reused from |
| --- | --- | --- |
| Web + PWA | Next.js App Router, TypeScript, Tailwind, Framer Motion | MEDA `apps/web` |
| Mobile | Expo Router (dev builds), native modules for sensors | MEDA `apps/mobile` |
| API | Node + Express + Prisma, server-side RBAC | MEDA `apps/api` |
| Database | PostgreSQL (SQLite for zero-setup dev), Prisma migrations | MEDA base + MEDIPAL entities |
| Shared | `shared-types`, `validation` (Zod), `api-client`, `design-system` | MEDA `packages/*` |
| Providers | Adapter pattern (AI, SMS, push, storage, location, blood, diagnostics) | MEDA + MEDIPAL |

## Per-module integration

### Identity / auth — MEDA (keep) + MEDIPAL gateway (drop)
Keep MEDA JWT + refresh + OTP + RBAC as the single auth system.
Drop MEDIPAL's HMAC gateway (`server/auth.mjs`) — the same trust boundary is
provided by MEDASTER JWT + server-side role checks. Documented in SECURITY_NOTES.

### Module 1 — Smart Shake SOS — MEDA (keep + extend)
- Keep: `EmergencyProfile`, `EmergencyContact`, `EmergencyEvent`, `EmergencyNotification`,
  `modules/emergency.ts`, mobile `shake.ts` / `ShakeWatcher.tsx` / `siren.ts` / countdown.
- Extend: unify per-recipient delivery statuses; add nearby emergency-hospital panel
  fed by the shared facility provider (§12); keep the explicit "assistance tool, not
  a dispatch service" limitation copy from MEDA `docs`/`README`.

### Module 2 — Meda AI Scanner — MEDA base + MEDIPAL AI Doctor
- Keep MEDA: conversations, documents, `PrescriptionExtraction`, `MedicineCache`,
  provider adapter, safety tests.
- Port MEDIPAL `server/ai.mjs` behaviour: **SSE streaming**, bounded image/video-frame
  support, `GET /api/ai/capabilities` boolean flags. Re-implement as a MEDASTER
  provider (`providers/ai.ts`) so keys stay server-side.
- Result: one AI module, one conversation store, one capability contract.

### Module 3 — Smart Bed Finder — MEDA (keep) + MEDIPAL directory (add)
- Keep MEDA hospital/ward/bed/bed-history models and the staff update path.
- Add MEDIPAL's keyless OSM facility discovery (`overpass.mjs` logic) as the
  **discovery** layer, kept strictly separate from **verified availability**
  (a mapped hospital is not proof of a free bed).

### Module 4 — Smart Blood Bridge — MEDA store + MEDIPAL architecture
- Keep MEDA `BloodBank` / `BloodInventory` / `BloodDonor` / `BloodRequest` writes.
- Port MEDIPAL: freshness ladder, provider adapter + retries, sync pipeline,
  scheduler, SSE live hub, e-RaktKosh adapter, and the `blood_public_availability`
  "no contact columns on public reads" view. All re-written against Prisma.
- Drop MEDIPAL's separate facility-credential console; fold its capabilities into
  the MEDASTER blood-bank admin dashboard driven by RBAC.

### Module 5 — Doctor Near You — NEW
- New Prisma models: `Doctor`, `DoctorAvailability`, `Appointment`.
- Discovery partly from the OSM provider (location only) + admin-entered verified profiles.
- Appointment lifecycle modelled on MEDIPAL `bookings`/`appointment_slots`
  (requested → confirmed → completed/cancelled). A booking is never shown as
  "confirmed" until a provider or a real integration confirms it.

### Module 6 — Smart Diagnostic Finder — MEDIPAL (port + rebuild UI)
- Port MEDIPAL's 21-entity model into Prisma: `DiagnosticLab` (as a provider),
  `DiagnosticTest`, `ProviderTestPrice`, `DiagnosticPackage`, `DiagnosticBooking`,
  `DiagnosticReport`, `PriceSource`.
- Keep MEDIPAL's non-negotiables: integer-paise amounts, `verified` prices require
  amount + source + date, no fabricated prices, practice/demo rows clearly labelled.
- Build the missing **side-by-side comparison UI** (up to 4 providers) and the
  **lab partner dashboard** (catalog, prices, packages, TAT, slots, home collection,
  accept/reject, report upload).

### Unified voice assistant — NEW
- New module in the API (intent → action) + a web/mobile voice UI.
- Speech uses the browser/OS Web Speech API (recognition + synthesis) — no key.
- Intents call real MEDASTER endpoints (navigate, search, explain report, call contact).
  Never a decorative chatbot.

### Unified map — converge
- Ship MEDA's `MapEmbed`/Geoapify path as the single map surface (lazy-loaded),
  with layers for hospitals, blood banks, labs, doctors. Retire MEDIPAL's separate
  Leaflet map component and reuse only its data plumbing.

### Additional features — NEW
- Digital Health Locker: MEDA `MedicalDocument` + categories/share links.
- Emergency Health ID: QR of user-approved fields only.
- Family Health Mode: `FamilyMember` + `Consent` models reusing MEDIPAL's
  `relationship` + masked-identity discipline (identity stored masked only).
- Medicine reminders + Smart Health Timeline: new small models driven by existing events.
- Low-connectivity: cache emergency contacts + profile; queue actions for retry.

## Database convergence

One Prisma schema (SQLite dev / PostgreSQL prod). Merge MEDIPAL entities as new
models (diagnostics, doctors, appointments, family, consent). Preserve every
integrity constraint MEDIPAL encoded in SQL as Prisma-level checks + a validation layer:

- verified price ⇒ amount + source + date present;
- confirmed booking ⇒ real schedule source;
- paid payment ⇒ provider ≠ none;
- masked identity complete-or-absent, always ending in 4 visible digits.

## Provider adapters (one interface each)

`LocationProvider` (Geoapify/Google/none), `AiProvider` (openai/gemini/mock),
`SmsProvider`, `PushProvider`, `StorageProvider`, `BloodProvider` (e-RaktKosh),
`FacilityProvider` (OSM Overpass/Nominatim), `PaymentProvider` (Razorpay).
Each: timeout, bounded retry, rate limit, and an honest `not_configured` state.

## What is deliberately NOT carried over

- MEDIPAL's separate Vite frontend and its Leaflet-only map.
- MEDIPAL's dual MPA/`server/index.mjs` request router (replaced by Express routes).
- Duplicate hospital/bed/blood/document/audit models from MEDIPAL.
- MEDIPAL HMAC gateway auth and its per-domain admin keys (replaced by RBAC).
- Any mock provider response presented as real (must stay labelled / `not_configured`).

## Execution order (master prompt §20)

1. Audit + foundation (this doc + design system + auth + schema).
2. Integrate LIFE GUARD → Module 1; MEDA AI → Module 2; MEDIPAL → Module 4 + 6.
3. Build Module 5, comparison UI, booking, provider dashboards, Health Locker, Health ID, family.
4. Unified assistant, prescription→diagnostics, one map, one notification stream.
5. Premium responsive UI + mobile navigation + native emergency.
6. Test all flows, lint, typecheck, build; prepare deployment docs.
