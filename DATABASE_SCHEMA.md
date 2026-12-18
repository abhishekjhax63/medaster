# MEDASTER — DATABASE_SCHEMA.md

The Prisma data model, the SQLite-development vs PostgreSQL/PostGIS-production split,
migrations, geo differences, the labelled seed strategy and an entity overview.

Primary sources: `apps/api/prisma/schema.prisma` (SQLite dev),
`apps/api/prisma/postgres/schema.prisma` (PostgreSQL prod),
`apps/api/prisma/postgres/migrations/*`, `apps/api/prisma/seed.ts`,
and `packages/shared-types/src/enums.ts` (enum values).

## 1. Two schemas, one model

| | Development | Production |
| --- | --- | --- |
| File | `apps/api/prisma/schema.prisma` | `apps/api/prisma/postgres/schema.prisma` |
| Provider | `sqlite` | `postgresql` |
| Database | SQLite file (`DATABASE_URL=file:./dev.db`) | PostgreSQL (+ PostGIS extension) |
| Migrations | none (schema is pushed) | SQL, under `apps/api/prisma/postgres/migrations/` |
| Purpose | zero-setup local run | deployable, indexed, geo-enabled |

Both files declare the **same 44 models**; the PostgreSQL file is the SQLite model
translated to `postgresql`. Keep them synchronized — this is stated in both file headers.

> Important nuance (verifiable from `apps/api/package.json`): the generic npm scripts
> `db:generate`, `db:push` and `db:migrate` all resolve to
> `--schema prisma/postgres/schema.prisma`, i.e. they target the **PostgreSQL** schema.
> The SQLite schema is the zero-setup development schema but is not selected by a root
> npm script — target it directly with Prisma (e.g. `npx prisma db push --schema
> prisma/schema.prisma` from `apps/api`) when you want a SQLite database. See
> DEPLOYMENT_GUIDE.md for the exact command list.

## 2. Enums (stored as `String`)

SQLite has no native enums, scalar lists or JSON columns, so every enum-like column is a
`String` constrained in the application layer by `@medaster/validation`, with the canonical
value sets in `packages/shared-types/src/enums.ts`.

| Column(s) | Allowed values (source: `enums.ts`) |
| --- | --- |
| `User.role` | `PATIENT`, `DONOR`, `DOCTOR`, `HOSPITAL_ADMIN`, `HOSPITAL_STAFF`, `BLOOD_BANK_ADMIN`, `DIAGNOSTIC_ADMIN`, `PLATFORM_ADMIN` |
| `BloodInventory.bloodGroup`, `BloodDonor.bloodGroup`, `BloodRequest.bloodGroup` | `A+ A- B+ B- AB+ AB- O+ O-` (`BLOOD_GROUPS`) |
| `BloodInventory.component`, `BloodRequest.component` | `WHOLE_BLOOD`, `PACKED_RED_CELLS`, `PLATELETS`, `PLASMA`, `CRYOPRECIPITATE` (`BLOOD_COMPONENTS`) |
| `BloodInventory.stockStatus` | `AVAILABLE`, `LOW`, `CRITICAL`, `OUT_OF_STOCK`, `UNKNOWN` (`STOCK_STATUSES`) |
| `*.verificationStatus` (facilities/donors/prices) | `UNVERIFIED`, `PENDING`, `VERIFIED`, `REJECTED` (`VERIFICATION_STATUSES`) |
| `BloodRequest.status` | `PENDING`, `SEARCHING`, `MATCHED`, `FULFILLED`, `CANCELLED`, `EXPIRED` (`BLOOD_REQUEST_STATUSES`) |
| `EmergencyEvent.status` | `TRIGGERED`, `COUNTDOWN`, `CANCELLED`, `SIMULATED`, `DISPATCHED`, `PARTIALLY_DELIVERED`, `FAILED`, `RESOLVED` (`EMERGENCY_EVENT_STATUSES`) |
| `EmergencyEvent.triggerType` | `SHAKE_DETECTED`, `MANUAL_SOS`, `TEST` (`EMERGENCY_TRIGGER_TYPES`) |
| `EmergencyNotification.channel` | `SMS`, `PUSH`, `IN_APP`, `CALL` (`NOTIFICATION_CHANNELS`) |
| `EmergencyNotification.status` | `PENDING`, `SENT`, `SIMULATED`, `FAILED`, `DELIVERED` (`NOTIFICATION_STATUSES`) |
| `Notification.channel` / `.status` | same channel/status sets as above |
| `HospitalWard.category`, `HospitalBed.category` | `GENERAL`, `ICU`, `EMERGENCY`, `PRIVATE`, `PEDIATRIC`, `MATERNITY`, `ISOLATION` (`BED_CATEGORIES`) |
| `HospitalBed.state` | `AVAILABLE`, `OCCUPIED`, `RESERVED`, `AWAITING_CLEANING`, `UNAVAILABLE`, `UNKNOWN` (`BED_STATES`) |
| `HospitalBed.source`, `BedStatusHistory.source`, `BloodInventory.source` | `MANUAL`, `HIS`, `CCTV`, `STAFF`, `DEMO`, `IMPORT` (`BED_DATA_SOURCES`) |
| `HospitalIntegration.status`, `Hospital.bedIntegrationStatus`, `CctvCameraConfig.status` | `CONNECTED`, `NOT_CONNECTED`, `DEGRADED`, `ERROR` (`INTEGRATION_STATUSES`) |
| `AiMessage.role` / `.kind` | `USER`/`ASSISTANT`/`SYSTEM`; `TEXT`/`IMAGE`/`DOCUMENT`/`AUDIO` (`AI_MESSAGE_ROLES`, `AI_MESSAGE_KINDS`) |
| `UserProfile.gender`, `FamilyMember.gender` | `MALE`, `FEMALE`, `OTHER`, `UNDISCLOSED` (`GENDERS`) |
| `EmergencyProfile.alertLanguage`, `UserProfile.preferredLanguage` | `en`, `hi`, `mr`, `ta`, `te`, `bn`, `kn` (`ALERT_LANGUAGES`) |
| `EmergencyProfile.sensitivity` | `LOW`, `MEDIUM`, `HIGH` (`SENSOR_SENSITIVITY_LEVELS`) |
| `Appointment.status` / `.mode` | `REQUESTED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`; `IN_PERSON`, `VIDEO`, `PHONE` (`APPOINTMENT_STATUSES`, `APPOINTMENT_MODES`) |
| `DiagnosticBooking.status` / `.collectionMode` | `REQUESTED`, `CONFIRMED`, `SAMPLE_COLLECTED`, `REPORT_READY`, `COMPLETED`, `CANCELLED`; `LAB_VISIT`, `HOME_COLLECTION` (`DIAGNOSTIC_BOOKING_STATUSES`, `COLLECTION_MODES`) |
| `DiagnosticReport.status` | `PENDING`, `IN_PROGRESS`, `READY`, `DELIVERED`, `CANCELLED` (`DIAGNOSTIC_REPORT_STATUSES`) |
| `ProviderTestPrice.verificationStatus` | `UNVERIFIED`, `VERIFIED`, `STALE`, `REJECTED` (`PRICE_VERIFICATION_STATUSES`) |
| `ProviderTestPrice.source`, `DiagnosticLab.dataSource`, `Doctor.dataSource` | `PLATFORM`, `OSM`, `ERAKTKOSH`, `PARTNER`, `MANUAL`, `DEMO_CATALOG` (`RECORD_DATA_SOURCES`) |
| `FamilyMember.relation` | `SPOUSE`, `CHILD`, `PARENT`, `SIBLING`, `GRANDPARENT`, `OTHER` (`FAMILY_RELATIONS`) |
| `MedicineReminder.frequency` | `DAILY`, `ALTERNATE_DAYS`, `WEEKLY`, `CUSTOM` (`REMINDER_FREQUENCIES`) |
| `HealthTimelineEvent.kind` | `CONSULTATION`, `VACCINATION`, `DIAGNOSTIC`, `PRESCRIPTION`, `ADMISSION`, `ALLERGY`, `SURGERY`, `NOTE` (`TIMELINE_EVENT_KINDS`) |
| `Consent.scope` | `EMERGENCY_ACCESS`, `FAMILY_ACCESS`, `PROVIDER_SHARING`, `RESEARCH`, `MARKETING` (`CONSENT_SCOPES`) |
| `PriceSource.reliability` | `HIGH`, `MEDIUM`, `LOW` |

Deliverability/freshness vocabulary: `FRESHNESS_LEVELS` = `LIVE`, `RECENT`, `STALE`,
`OUTDATED`, `UNKNOWN` (computed by `buildProvenance`/`freshnessFrom` in
`apps/api/src/lib/provenance.ts`, not stored). `PLATFORM_MODES` = `demo`, `production`.

`PERMISSIONS` (also in `enums.ts`) is the server-side authorization matrix; there is no
permission column — permissions are derived from the user's role and checked in
middleware (`apps/api/src/middleware/auth.ts`).

## 3. Models (key fields)

### Identity

| Model | Key fields | Notes |
| --- | --- | --- |
| `User` | `id`, `email?` (unique), `phone?` (unique), `passwordHash?`, `role` (default `PATIENT`), `isActive`, `isPhoneVerified`, `isEmailVerified`, `lastLoginAt?`, `deletedAt?` | Soft-delete via `deletedAt`; `@@index([role])` |
| `UserProfile` | `userId` (unique), `fullName`, `dateOfBirth?`, `gender?`, `addressLine?`, `city?`, `state?`, `postcode?`, `country?`, `latitude?`, `longitude?`, `preferredLanguage` | `@@index([city])` |
| `UserSession` | `userId`, `tokenId` (unique), `userAgent?`, `ipAddress?`, `expiresAt`, `revokedAt?` | DB-backed session for revocation |
| `OtpCode` | `identifier`, `purpose`, `codeHash`, `attempts`, `consumedAt?`, `expiresAt` | Hash = `sha256(identifier:code)`; max 5 attempts |

### Emergency SOS

| Model | Key fields | Notes |
| --- | --- | --- |
| `EmergencyProfile` | `userId` (unique), `fullName`, `mobileNumber`, `alertLanguage`, `alertMessage`, `sirenId`, `sensitivity` (default `MEDIUM`), `locationPermissionGranted`, `testModeEnabled`, `featureEnabled`, `setupCompletedAt?` | `@@index([featureEnabled])` |
| `EmergencyContact` | `emergencyProfileId`, `name`, `phone`, `relationship?`, `isVerified`, `priority`, `deletedAt?` | `MAX_EMERGENCY_CONTACTS` limit enforced in module |
| `EmergencyEvent` | `userId`, `triggerType`, `status`, `isTest`, `sensorMeta?`, `detectedAt`, `cancelledAt?`, `resolvedAt?`, `latitude?`, `longitude?`, `locationAccuracyMeters?`, `resolvedAddress?`, `mapLink?`, `dispatchStartedAt?` | Duplicate-alert prevention (60 s) in module |
| `EmergencyNotification` | `emergencyEventId`, `emergencyContactId?`, `channel` (default `SMS`), `recipient`, `messageBody?`, `status` (default `PENDING`), `providerMessageId?`, `providerName?`, `retryCount`, `sentAt?`, `deliveredAt?` | Per-recipient delivery status |

### Blood

| Model | Key fields | Notes |
| --- | --- | --- |
| `BloodBank` | `name`, `licenseNumber?`, `phone`, address + `latitude`/`longitude`, `openingHours?`, `verificationStatus`, `isDemo`, `isActive`, `deletedAt?` | `@@index([city])`, `@@index([verificationStatus])` |
| `BloodBankAdmin` | `bloodBankId`, `userId` | `@@unique([bloodBankId, userId])` |
| `BloodInventory` | `bloodBankId`, `bloodGroup`, `component`, `unitsAvailable`, `reservedUnits`, `stockStatus`, `expiresAt?`, `source`, `verificationStatus`, `lastUpdatedAt` | `@@unique([bloodBankId, bloodGroup, component])` |
| `BloodDonor` | `userId?` (unique), `name`, `phone`, `bloodGroup`, `city?`, `latitude?`, `longitude?`, `isAvailable`, `consentGiven`, `verificationStatus`, `lastDonationDate?` | Phone masked on public reads |
| `BloodRequest` | `requesterUserId`, `patientName`, `bloodGroup`, `component`, `unitsRequired`, `hospitalId?`, `hospitalName?`, `contactName`, `contactPhone`, `urgency` (default `URGENT`), `status` (default `PENDING`), `latitude?`, `longitude?`, `statusHistory?` | Owner may cancel only |

### Hospitals & beds

| Model | Key fields | Notes |
| --- | --- | --- |
| `Hospital` | `name`, `registrationNumber?`, `phone`, `emergencyPhone?`, address + `latitude`/`longitude`, `verificationStatus`, `isDemo`, `hasLiveBedIntegration`, `bedIntegrationStatus` (default `NOT_CONNECTED`), `lastSyncedAt?`, `adminUserId?` | Live availability only when integration connected |
| `HospitalStaff` | `hospitalId`, `userId`, `role` (default `STAFF`) | `@@unique([hospitalId, userId])` |
| `HospitalWard` | `hospitalId`, `name`, `category`, `floor?` | `@@index([hospitalId])` |
| `HospitalBed` | `hospitalId`, `wardId`, `label`, `category`, `state` (default `UNKNOWN`), `source`, `confidence?`, `lastVerifiedByStaffId?`, `lastUpdatedAt` | `@@unique([hospitalId, wardId, label])` |
| `BedStatusHistory` | `bedId`, `hospitalId`, `previousState?`, `newState`, `source`, `changedByUserId?`, `confidence?`, `note?` | Append-only accountability |
| `HospitalIntegration` | `hospitalId`, `kind`, `label`, `status`, `endpointUrl?`, `credentialsEnc?`, `lastSyncAt?`, `lastErrorMessage?` | Credentials encrypted (`encryptSecret`) |
| `CctvCameraConfig` | `hospitalId`, `wardId?`, `label`, `streamUrlEnc?`, `status`, `bedZonesConfigured`, `calibrationData?`, `calibratedAt?` | Stream URL encrypted |

### MEDASTER AI & documents

| Model | Key fields | Notes |
| --- | --- | --- |
| `AiConversation` | `userId`, `title`, `deletedAt?` | `@@index([userId, updatedAt])` |
| `AiMessage` | `conversationId`, `role`, `kind` (default `TEXT`), `content`, `safetyMeta?`, `provider?`, `model?`, `tokenUsage?`, `errorMessage?` | `safetyMeta` = JSON string |
| `AiMessageAttachment` | `messageId`, `kind`, `fileName`, `mimeType`, `sizeBytes`, `storageKey` | ≤10 MB enforced |
| `MedicalDocument` | `userId`, `kind`, `fileName`, `mimeType`, `sizeBytes`, `storageKey`, `deletedAt?` | Health Locker |
| `PrescriptionExtraction` | `documentId` (unique), `rawText`, `medicinesJson`, `doctorInstructions?`, `ocrProvider`, `confidence?` | Draft, not a prescription |
| `MedicineCache` | `queryKey` (unique), `payloadJson`, `provider`, `expiresAt` | `@@index([expiresAt])` |

### Notifications, audit, settings

| Model | Key fields | Notes |
| --- | --- | --- |
| `Notification` | `userId`, `title`, `body`, `channel` (default `IN_APP`), `status` (default `PENDING`), `isRead`, `dataJson?` | `@@index([userId, createdAt])` |
| `AuditLog` | `actorUserId?`, `actorRole?`, `action`, `entity`, `entityId?`, `metadataJson?`, `ipAddress?`, `userAgent?` | Append-only; errors swallowed on write |
| `PlatformSetting` | `key` (PK), `value`, `updatedAt` | Admin system-config |

### Doctors & appointments

| Model | Key fields | Notes |
| --- | --- | --- |
| `Doctor` | `userId?` (unique), `fullName`, registration fields, `qualificationsJson?`, `specialitiesJson?`, `yearsExperience?`, `languagesJson?`, `bio?`, address + `latitude?`/`longitude?`, `consultationFee?`, `currency` (default `INR`), `dataSource` (default `PLATFORM`), `verificationStatus`, `isDemo`, `isAcceptingAppointments` | Verified only with a real registration source |
| `DoctorAvailability` | `doctorId`, `dayOfWeek`, `startTime`, `endTime`, `slotMinutes` (default `15`), `mode` (default `IN_PERSON`), `capacity?`, `source`, `lastConfirmedAt?` | `@@index([doctorId, dayOfWeek])` |
| `Appointment` | `userId`, `doctorId`, `scheduledAt`, `durationMinutes`, `mode`, `status` (default `REQUESTED`), `reason?`, `confirmationSource?`, `confirmationCode?`, `confirmedAt?`, `cancelledAt?` | `CONFIRMED` only when a real source accepts |

### Diagnostics

| Model | Key fields | Notes |
| --- | --- | --- |
| `DiagnosticLab` | `name`, `ownerUserId?`, address + `latitude?`/`longitude?`, `homeCollectionAvailable`, `homeCollectionFee?`, `accreditationsJson?`, `dataSource`, `verificationStatus`, `isDemo` | — |
| `DiagnosticTest` | `labId?`, `name`, `slug`, `category?`, `sampleType?`, `fastingRequired`, `reportTatHours?`, `dataSource`, `verificationStatus`, `isDemo` | `@@index([slug])` |
| `ProviderTestPrice` | `labId`, `testId`, `amount`, `currency` (default `INR`), `source?`, `sourceUrl?`, `effectiveFrom?`, `effectiveTo?`, `verificationStatus`, `verifiedAt?`, `verifiedByUserId?`, `capturedAt` | `@@unique([labId, testId])`; VERIFIED needs amount + source + date |
| `DiagnosticPackage` | `labId`, `name`, `testIdsJson?`, `amount?`, `source?`, `verificationStatus`, `isActive` | — |
| `DiagnosticBooking` | `userId`, `labId`, `scheduledAt`, `collectionMode` (default `LAB_VISIT`), `status` (default `REQUESTED`), `addressLine?`, `latitude?`, `longitude?`, `totalAmount?`, `confirmationSource?`, `confirmedAt?` | Total counts only on-record prices |
| `DiagnosticBookingItem` | `bookingId`, `testId`, `priceId?`, `amount?`, `currency` | — |
| `DiagnosticReport` | `bookingId` (unique), `labId`, `status` (default `PENDING`), `fileDocumentId?`, `summaryJson?`, `reportedAt?`, `verificationStatus`, `source?` | — |
| `PriceSource` | `key` (unique), `label`, `description?`, `reliability` (default `MEDIUM`), `isActive` | Reference data |

### Family, reminders, timeline, health ID

| Model | Key fields | Notes |
| --- | --- | --- |
| `FamilyMember` | `ownerUserId`, `linkedUserId?`, `fullName`, `relation`, `dateOfBirth?`, `gender?`, `bloodGroup?`, `identityMasked`, `allergiesJson?`, `conditionsJson?`, `emergencyContactPhone?`, `consentVersion?`, `consentedAt?` | Ownership enforced (`assertMemberOwned`) |
| `MedicineReminder` | `userId`, `familyMemberId?`, `medicineName`, `dosage?`, `frequency` (default `DAILY`), `timesJson?`, `daysOfWeekJson?`, `startDate`, `endDate?`, `isActive`, `lastTakenAt?` | — |
| `HealthTimelineEvent` | `userId`, `familyMemberId?`, `kind`, `title`, `summary?`, `occurredAt`, `sourceType?`, `sourceId?`, `dataJson?` | `@@index([userId, occurredAt])` |
| `EmergencyHealthId` | `userId` (unique), `publicToken` (unique), `bloodGroup?`, `allergiesJson?`, `conditionsJson?`, `medicationsJson?`, `organDonor`, `contactsJson?`, `isActive`, `accessPin?`, `expiresAt?`, `lastAccessedAt?` | Public token = `randomBytes(16).hex`; PIN = `sha256` |
| `Consent` | `userId`, `scope`, `granted`, `version?`, `grantedAt?`, `revokedAt?`, `metadataJson?` | `@@index([userId, scope])` |

## 4. Migrations

`apps/api/prisma/postgres/migrations/` (with `migration_lock.toml`):

| Migration | Contents |
| --- | --- |
| `0001_initial` | Creates the `public` schema and the core tables (User, UserProfile, UserSession, OtpCode, …) with `TEXT`/`BOOLEAN`/`TIMESTAMP(3)` columns and `CURRENT_TIMESTAMP` defaults |
| `0002_postgis` | `CREATE EXTENSION IF NOT EXISTS postgis`, then two GiST expression indexes on `Hospital` and `BloodBank` |
| `0003_doctors_diagnostics_family` | Adds the doctor, appointment, diagnostic and family tables (e.g. `Doctor` with `DOUBLE PRECISION` lat/lng, currency default `INR`, `isDemo`, `verificationStatus`) |

Apply them from the workspace root with `npm run db:migrate:postgres`
(`prisma migrate deploy`). Do not use `db:push` in production (see DEPLOYMENT.md).

## 5. Geo columns — the SQLite vs PostGIS difference

- **Development (SQLite):** `Hospital`, `BloodBank`, `UserProfile`, `BloodDonor`,
  `Doctor`, `DiagnosticLab` and `EmergencyEvent` store plain `Float?` `latitude` /
  `longitude`. Distance is computed in application code (haversine, e.g.
  `apps/api/src/lib/geo.ts` `distanceMeters`) and proximity search uses a
  latitude/longitude bounding box (`boundingBox(origin, radiusKm)` in the hospital and
  blood handlers).
- **Production (PostgreSQL + PostGIS):** the model still declares `latitude` /
  `longitude` (`DOUBLE PRECISION`). Migration `0002_postgis` adds spatial *indexes*
  rather than a geometry column:

  ```sql
  CREATE EXTENSION IF NOT EXISTS postgis;

  CREATE INDEX "Hospital_location_geography_gix"
  ON "Hospital"
  USING GIST ((ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography));

  CREATE INDEX "BloodBank_location_geography_gix"
  ON "BloodBank"
  USING GIST ((ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography));
  ```

- **Current behaviour (honest):** the search handlers still use bounding-box filtering on
  the lat/lng columns; the PostGIS GiST indexes exist to accelerate those coordinate
  predicates but radius queries are **not yet rewritten to PostGIS `ST_DWithin`**.
  This is also noted in DEPLOYMENT.md. No model declares a PostGIS `geometry` column.

## 6. Seed strategy (demo, labelled)

`apps/api/prisma/seed.ts` populates a complete, clearly-labelled demo dataset. Run with
`npm run db:seed`. Properties:

- **Labelled demo only.** Every facility is named with a `DEMO …` prefix and carries
  `isDemo: true`; hospitals/blood banks are seeded with `verificationStatus: 'PENDING'`.
- **Demo accounts** (password `MedaDemo@123`): `admin@medaster.demo` (PLATFORM_ADMIN),
  `hospital@medaster.demo`, `bloodbank@medaster.demo`, `doctor@medaster.demo`,
  `lab@medaster.demo`, `patient@medaster.demo`.
- **Hospitals** (4) in Mumbai/Navi Mumbai, with wards (`General Ward A`, `ICU`,
  `Emergency`, `Private Rooms`) and deterministic beds (a seeded RNG so re-seeding is
  stable). One hospital is `hasLiveBedIntegration: true` with a demo HIS integration;
  its beds use `source: 'HIS'`, others `source: 'DEMO'`.
- **Blood banks** (3) with inventory for every `BLOOD_GROUPS × BLOOD_COMPONENTS`
  combination, `source: 'DEMO'`, `verificationStatus: 'PENDING'`, derived `stockStatus`.
- **Doctor** (`DEMO Dr. Ananya Sharma`) with weekday availability, `isDemo: true`,
  `dataSource: 'PLATFORM'`, `verificationStatus: 'UNVERIFIED'`.
- **Diagnostics**: `DEMO Diagnostics & Pathology` lab with 4 tests (CBC, Lipid Profile,
  HbA1c, Thyroid) and `ProviderTestPrice` rows marked `VERIFIED` with
  `source: 'DEMO_CATALOG'`.
- A welcome `Notification` explaining the demo environment.

No production record is created by the seed. Demo visibility is also gated at read time
by `MEDASTER_MODE` (non-demo hides `isDemo`/unverified facilities).

## 7. Entity-relationship overview

```
User 1─1 UserProfile
User 1─* UserSession                User 1─1 EmergencyProfile 1─* EmergencyContact
User 1─* EmergencyEvent 1─* EmergencyNotification                 │
User 1─? BloodDonor                 User 1─* BloodRequest         │
User 1─* AiConversation 1─* AiMessage 1─* AiMessageAttachment
User 1─* MedicalDocument 1─? PrescriptionExtraction
User 1─* Notification               User 1─* AuditLog (actor, SetNull)
User 1─? Doctor 1─* DoctorAvailability ;  Doctor 1─* Appointment *─1 User
User 1─* DiagnosticBooking 1─* DiagnosticBookingItem ; 1─? DiagnosticReport
User 1─* FamilyMember (owner)       User 1─* MedicineReminder      User 1─* HealthTimelineEvent
User 1─1 EmergencyHealthId          User 1─* Consent

BloodBank 1─* BloodInventory        BloodBank 1─* BloodBankAdmin *─1 User
Hospital 1─* HospitalWard 1─* HospitalBed
Hospital 1─* BedStatusHistory       Hospital 1─* HospitalIntegration   Hospital 1─* CctvCameraConfig
Hospital 1─* HospitalStaff *─1 User

DiagnosticLab 1─* DiagnosticTest    DiagnosticLab 1─* ProviderTestPrice *─1 DiagnosticTest
DiagnosticLab 1─* DiagnosticPackage DiagnosticLab 1─* DiagnosticBooking 1─* DiagnosticBookingItem
DiagnosticLab 1─* DiagnosticReport
```

Key integrity rules encoded by the model + application layer (from
`MIGRATION_PLAN.md` and the schema comments): a verified price requires amount + source +
date; a confirmed booking requires a real schedule source; a doctor is verified only with
a real registration source; masked family identity is complete-or-absent. Cascades are
`onDelete: Cascade` for owned rows and `SetNull` for optional actor/owner links
(e.g. `AuditLog.actorUserId`, `BloodDonor.userId`, `Doctor.userId`).
