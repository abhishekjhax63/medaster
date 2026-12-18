-- CreateTable
CREATE TABLE "Doctor" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "registrationCouncil" TEXT,
    "registrationVerified" BOOLEAN NOT NULL DEFAULT false,
    "registrationSource" TEXT,
    "registrationSourceUrl" TEXT,
    "registrationVerifiedAt" TIMESTAMP(3),
    "qualificationsJson" TEXT,
    "specialitiesJson" TEXT,
    "yearsExperience" INTEGER,
    "languagesJson" TEXT,
    "bio" TEXT,
    "hospitalId" TEXT,
    "clinicName" TEXT,
    "addressLine" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postcode" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "phone" TEXT,
    "consultationFee" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "dataSource" TEXT NOT NULL DEFAULT 'PLATFORM',
    "dataSourceUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isAcceptingAppointments" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Doctor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoctorAvailability" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "slotMinutes" INTEGER NOT NULL DEFAULT 15,
    "mode" TEXT NOT NULL DEFAULT 'IN_PERSON',
    "capacity" INTEGER,
    "effectiveFrom" TIMESTAMP(3),
    "effectiveTo" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'DOCTOR_PROVIDED',
    "lastConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 15,
    "mode" TEXT NOT NULL DEFAULT 'IN_PERSON',
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT,
    "confirmationSource" TEXT,
    "confirmationCode" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticLab" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerUserId" TEXT,
    "addressLine" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postcode" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "phone" TEXT,
    "email" TEXT,
    "homeCollectionAvailable" BOOLEAN NOT NULL DEFAULT false,
    "homeCollectionFee" DOUBLE PRECISION,
    "openingHoursJson" TEXT,
    "accreditationsJson" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'PLATFORM',
    "dataSourceUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticLab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticTest" (
    "id" TEXT NOT NULL,
    "labId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT,
    "description" TEXT,
    "sampleType" TEXT,
    "fastingRequired" BOOLEAN NOT NULL DEFAULT false,
    "reportTatHours" INTEGER,
    "dataSource" TEXT NOT NULL DEFAULT 'PLATFORM',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderTestPrice" (
    "id" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "source" TEXT,
    "sourceUrl" TEXT,
    "effectiveFrom" TIMESTAMP(3),
    "effectiveTo" TIMESTAMP(3),
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderTestPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticPackage" (
    "id" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "testIdsJson" TEXT,
    "amount" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "source" TEXT,
    "sourceUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticBooking" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "collectionMode" TEXT NOT NULL DEFAULT 'LAB_VISIT',
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "addressLine" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "totalAmount" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "confirmationSource" TEXT,
    "confirmationCode" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticBookingItem" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "priceId" TEXT,
    "amount" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',

    CONSTRAINT "DiagnosticBookingItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticReport" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "fileDocumentId" TEXT,
    "summaryJson" TEXT,
    "reportedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceSource" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "reliability" TEXT NOT NULL DEFAULT 'MEDIUM',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyMember" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "linkedUserId" TEXT,
    "fullName" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "gender" TEXT,
    "bloodGroup" TEXT,
    "identityMasked" BOOLEAN NOT NULL DEFAULT false,
    "allergiesJson" TEXT,
    "conditionsJson" TEXT,
    "emergencyContactPhone" TEXT,
    "avatarUrl" TEXT,
    "consentVersion" TEXT,
    "consentedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicineReminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "medicineName" TEXT NOT NULL,
    "dosage" TEXT,
    "instructions" TEXT,
    "frequency" TEXT NOT NULL DEFAULT 'DAILY',
    "timesJson" TEXT,
    "daysOfWeekJson" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastTakenAt" TIMESTAMP(3),
    "lastNotifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicineReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthTimelineEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "sourceType" TEXT,
    "sourceId" TEXT,
    "dataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealthTimelineEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmergencyHealthId" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "publicToken" TEXT NOT NULL,
    "bloodGroup" TEXT,
    "allergiesJson" TEXT,
    "conditionsJson" TEXT,
    "medicationsJson" TEXT,
    "organDonor" BOOLEAN NOT NULL DEFAULT false,
    "contactsJson" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "accessPin" TEXT,
    "expiresAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmergencyHealthId_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL DEFAULT false,
    "version" TEXT,
    "grantedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Consent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Doctor_userId_key" ON "Doctor"("userId");

-- CreateIndex
CREATE INDEX "Doctor_city_idx" ON "Doctor"("city");

-- CreateIndex
CREATE INDEX "Doctor_hospitalId_idx" ON "Doctor"("hospitalId");

-- CreateIndex
CREATE INDEX "Doctor_verificationStatus_idx" ON "Doctor"("verificationStatus");

-- CreateIndex
CREATE INDEX "DoctorAvailability_doctorId_dayOfWeek_idx" ON "DoctorAvailability"("doctorId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "Appointment_userId_scheduledAt_idx" ON "Appointment"("userId", "scheduledAt");

-- CreateIndex
CREATE INDEX "Appointment_doctorId_scheduledAt_idx" ON "Appointment"("doctorId", "scheduledAt");

-- CreateIndex
CREATE INDEX "Appointment_status_idx" ON "Appointment"("status");

-- CreateIndex
CREATE INDEX "DiagnosticLab_city_idx" ON "DiagnosticLab"("city");

-- CreateIndex
CREATE INDEX "DiagnosticLab_verificationStatus_idx" ON "DiagnosticLab"("verificationStatus");

-- CreateIndex
CREATE INDEX "DiagnosticTest_slug_idx" ON "DiagnosticTest"("slug");

-- CreateIndex
CREATE INDEX "DiagnosticTest_category_idx" ON "DiagnosticTest"("category");

-- CreateIndex
CREATE INDEX "ProviderTestPrice_verificationStatus_idx" ON "ProviderTestPrice"("verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderTestPrice_labId_testId_key" ON "ProviderTestPrice"("labId", "testId");

-- CreateIndex
CREATE INDEX "DiagnosticPackage_labId_idx" ON "DiagnosticPackage"("labId");

-- CreateIndex
CREATE INDEX "DiagnosticBooking_userId_scheduledAt_idx" ON "DiagnosticBooking"("userId", "scheduledAt");

-- CreateIndex
CREATE INDEX "DiagnosticBooking_labId_scheduledAt_idx" ON "DiagnosticBooking"("labId", "scheduledAt");

-- CreateIndex
CREATE INDEX "DiagnosticBooking_status_idx" ON "DiagnosticBooking"("status");

-- CreateIndex
CREATE INDEX "DiagnosticBookingItem_bookingId_idx" ON "DiagnosticBookingItem"("bookingId");

-- CreateIndex
CREATE INDEX "DiagnosticBookingItem_testId_idx" ON "DiagnosticBookingItem"("testId");

-- CreateIndex
CREATE UNIQUE INDEX "DiagnosticReport_bookingId_key" ON "DiagnosticReport"("bookingId");

-- CreateIndex
CREATE INDEX "DiagnosticReport_labId_idx" ON "DiagnosticReport"("labId");

-- CreateIndex
CREATE INDEX "DiagnosticReport_status_idx" ON "DiagnosticReport"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PriceSource_key_key" ON "PriceSource"("key");

-- CreateIndex
CREATE INDEX "FamilyMember_ownerUserId_idx" ON "FamilyMember"("ownerUserId");

-- CreateIndex
CREATE INDEX "MedicineReminder_userId_idx" ON "MedicineReminder"("userId");

-- CreateIndex
CREATE INDEX "MedicineReminder_isActive_idx" ON "MedicineReminder"("isActive");

-- CreateIndex
CREATE INDEX "HealthTimelineEvent_userId_occurredAt_idx" ON "HealthTimelineEvent"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "HealthTimelineEvent_kind_idx" ON "HealthTimelineEvent"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "EmergencyHealthId_userId_key" ON "EmergencyHealthId"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmergencyHealthId_publicToken_key" ON "EmergencyHealthId"("publicToken");

-- CreateIndex
CREATE INDEX "Consent_userId_scope_idx" ON "Consent"("userId", "scope");

-- AddForeignKey
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorAvailability" ADD CONSTRAINT "DoctorAvailability_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticTest" ADD CONSTRAINT "DiagnosticTest_labId_fkey" FOREIGN KEY ("labId") REFERENCES "DiagnosticLab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderTestPrice" ADD CONSTRAINT "ProviderTestPrice_labId_fkey" FOREIGN KEY ("labId") REFERENCES "DiagnosticLab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderTestPrice" ADD CONSTRAINT "ProviderTestPrice_testId_fkey" FOREIGN KEY ("testId") REFERENCES "DiagnosticTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticPackage" ADD CONSTRAINT "DiagnosticPackage_labId_fkey" FOREIGN KEY ("labId") REFERENCES "DiagnosticLab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticBooking" ADD CONSTRAINT "DiagnosticBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticBooking" ADD CONSTRAINT "DiagnosticBooking_labId_fkey" FOREIGN KEY ("labId") REFERENCES "DiagnosticLab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticBookingItem" ADD CONSTRAINT "DiagnosticBookingItem_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "DiagnosticBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticBookingItem" ADD CONSTRAINT "DiagnosticBookingItem_testId_fkey" FOREIGN KEY ("testId") REFERENCES "DiagnosticTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticReport" ADD CONSTRAINT "DiagnosticReport_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "DiagnosticBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticReport" ADD CONSTRAINT "DiagnosticReport_labId_fkey" FOREIGN KEY ("labId") REFERENCES "DiagnosticLab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyMember" ADD CONSTRAINT "FamilyMember_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicineReminder" ADD CONSTRAINT "MedicineReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthTimelineEvent" ADD CONSTRAINT "HealthTimelineEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmergencyHealthId" ADD CONSTRAINT "EmergencyHealthId_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

