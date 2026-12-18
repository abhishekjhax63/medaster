# Deployment

This document separates features that run in this repository from services that still require provider credentials, hospital agreements, or additional implementation. A green status in MEDA means configuration is present; it is not a live SLA or delivery guarantee.

## Production API and Web

Use Node.js 20+, PostgreSQL, and PostGIS. Configure production environment variables in the hosting platform's secret manager; do not deploy a developer `.env`.

Required configuration:

- `NODE_ENV=production` and `MEDA_MODE=production`
- A unique, high-entropy `JWT_SECRET`
- `DATABASE_URL` for the production PostgreSQL database
- `API_PUBLIC_URL`, `WEB_PUBLIC_URL`, and `CORS_ORIGINS`
- `LOCATION_PROVIDER=geoapify` and server-side `LOCATION_API_KEY`
- `SMS_PROVIDER=twilio`, `msg91`, or `fast2sms` with valid provider credentials before enabling real SOS notifications
- A restricted browser maps key in `NEXT_PUBLIC_MAPS_API_KEY` when web map tiles are enabled

Apply the production schema and migrations from the workspace root:

```bash
npm run db:generate:postgres
npm run db:migrate:postgres
npm run build
npm start
```

The PostgreSQL Prisma schema and migrations are under `apps/api/prisma/postgres`. The migration installs PostGIS and GiST indexes for hospital and blood-bank coordinates. The current search handlers still use latitude/longitude bounding-box filtering; PostGIS radius queries are not yet wired into those handlers. Do not use `db:push` in production. The SQLite development database has no automated data migration to PostgreSQL.

Run the smoke checks against the deployed API:

```bash
API_SMOKE_BASE_URL=https://api.example.com npm run smoke
```

## Mobile Release

Set `EXPO_PUBLIC_API_URL` to the HTTPS production API before building. Review iOS signing, Android signing, app-store privacy declarations, notification permissions, location disclosures, and emergency-service disclaimers before publishing. Device permission prompts do not mean background monitoring is active.

## Integration Boundaries

- Geoapify autocomplete, reverse geocoding, nearby places, and routing are implemented behind the API adapter. Use server-side key restrictions and review Geoapify quotas and privacy terms.
- SMS adapters exist for Fast2SMS, Twilio and MSG91. Fast2SMS uses the Quick SMS route (`route=q`); OTP and other transactional traffic may require DLT registration and an approved 6-character sender id before operators will deliver it. Provider acceptance is recorded as `SENT`; `DELIVERED` requires a delivery callback, which is not implemented here. The console provider only logs metadata and records `SIMULATED`.
- Email OTP delivery is not implemented; production email OTP requests are reported as not sent (`EMAIL:unconfigured`). A push-notification adapter exists (`console` default, `expo` when `EXPO_ACCESS_TOKEN` is set); the console provider records `SIMULATED`, and `DELIVERED` is never assumed without a provider receipt. The password-reset flow reuses the SMS provider for phone identifiers.
- MEDA AI has an offline safety-oriented fallback plus OpenAI and Google Gemini adapters. Gemini keys issued by AI Studio now start with `AQ.`; both `AQ.` and legacy `AIza` keys are sent via the `x-goog-api-key` header against `generativelanguage.googleapis.com`. Image scanning and prescription extraction require a configured vision model and clinical validation; extracted content is a draft, not a prescription.
- Local document storage is implemented for development. S3/object-storage support is not implemented; `STORAGE_DRIVER=s3` fails startup instead of silently using local disk. Do not deploy local uploads to an ephemeral or multi-instance service.
- HIS ingestion accepts a canonical signed webhook payload, but each hospital still needs an authorized adapter, credentials, mapping, and operational agreement. Validate HMAC signing in the customer integration environment.
- The CCTV endpoint accepts detections from an external vision service; this repository does not include camera access, computer-vision inference, calibration tooling, or a deployed vision service. Camera configuration alone does not provide live bed detection.
- Shake SOS runs while the mobile app is active. Background motion detection and guaranteed background emergency dispatch are not implemented and are constrained by iOS/Android lifecycle behavior.
- Donor discovery exposes only consenting, available, verified donors with masked phone numbers. Donor verification and clinical suitability remain operational review steps; the app is not a blood transfusion matching authority.
- Production blood-bank and hospital search excludes demo and unverified facilities. Obtain facility verification and current inventory/bed feeds before relying on results.
- The admin console exposes verification (approve/reject), system settings, and CSV export. Every admin mutation is written to the audit log; the export endpoint is capped at 5000 rows per resource and always requires the platform-analytics permission. Verification of a donor additionally requires consent, availability, and a matching verified phone.

## Release Checklist

- Replace every development secret; set production CORS origins and HTTPS URLs.
- Apply PostgreSQL migrations and verify database backups, restore drills, retention, and access controls.
- Use a durable encrypted document-storage adapter before accepting real medical documents in production.
- Verify SMS sender registration, regional consent rules, delivery callbacks, retries, rate limits, and emergency escalation wording.
- Confirm hospital/blood-bank data agreements, facility verification, freshness SLAs, and incident ownership.
- Complete privacy/security review for health-data retention, consent withdrawal, access logs, encryption, and incident response.
- Test iOS and Android on physical devices, including permissions, denied location, network loss, canceled SOS, and actual provider failure.
- Keep Demo Mode enabled for demonstrations; confirm demo facilities and simulated alerts are visibly labeled.
