/**
 * MEDASTER seed script.
 * Creates a complete DEMO dataset so every feature can be exercised without a
 * real hospital integration. Every seeded facility is flagged `isDemo: true`
 * and named with a "DEMO" prefix so it can never be confused with real data.
 *
 * Run: npm run db:seed
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '@medaster/shared-types';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'MedaDemo@123';

async function hash(password: string) {
  return bcrypt.hash(password, 10);
}

type FacilitySeed = {
  name: string;
  phone: string;
  emergencyPhone?: string;
  email?: string;
  addressLine: string;
  city: string;
  state: string;
  postcode: string;
  lat: number;
  lng: number;
  liveConnected: boolean;
};

const HOSPITALS: FacilitySeed[] = [
  {
    name: 'DEMO Sunrise Multispeciality Hospital — Andheri',
    phone: '+912266770001',
    emergencyPhone: '+912266770911',
    addressLine: 'Demo Plaza, Andheri East',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400069',
    lat: 19.1136,
    lng: 72.8697,
    liveConnected: true,
  },
  {
    name: 'DEMO City Care Hospital — Bandra',
    phone: '+912266770002',
    emergencyPhone: '+912266770922',
    addressLine: 'Demo Road, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400050',
    lat: 19.0596,
    lng: 72.8295,
    liveConnected: false,
  },
  {
    name: 'DEMO Apex Medical Centre — Powai',
    phone: '+912266770003',
    addressLine: 'Demo Lake Road, Powai',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400076',
    lat: 19.1197,
    lng: 72.9051,
    liveConnected: false,
  },
  {
    name: 'DEMO Horizon Hospital — Navi Mumbai',
    phone: '+912266770004',
    addressLine: 'Demo Sector 12, Vashi',
    city: 'Navi Mumbai',
    state: 'Maharashtra',
    postcode: '400703',
    lat: 19.0771,
    lng: 72.9986,
    liveConnected: false,
  },
];

const BLOOD_BANKS: FacilitySeed[] = [
  {
    name: 'DEMO LifeFlow Blood Bank — Andheri',
    phone: '+912266880001',
    addressLine: 'Demo Cross Road, Andheri East',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400069',
    lat: 19.1178,
    lng: 72.8731,
    liveConnected: true,
  },
  {
    name: 'DEMO RedDrop Blood Centre — Dadar',
    phone: '+912266880002',
    addressLine: 'Demo Circle, Dadar West',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400028',
    lat: 19.0186,
    lng: 72.8442,
    liveConnected: true,
  },
  {
    name: 'DEMO Sanjeevani Blood Bank — Thane',
    phone: '+912266880003',
    addressLine: 'Demo Station Road, Thane West',
    city: 'Thane',
    state: 'Maharashtra',
    postcode: '400601',
    lat: 19.2183,
    lng: 72.9781,
    liveConnected: true,
  },
];

const WARD_TEMPLATE: { name: string; category: string; bedPrefix: string; total: number }[] = [
  { name: 'General Ward A', category: 'GENERAL', bedPrefix: 'GA', total: 12 },
  { name: 'ICU', category: 'ICU', bedPrefix: 'ICU', total: 8 },
  { name: 'Emergency', category: 'EMERGENCY', bedPrefix: 'ER', total: 6 },
  { name: 'Private Rooms', category: 'PRIVATE', bedPrefix: 'PR', total: 10 },
];

/** Deterministic pseudo-random so re-seeding produces the same demo state. */
function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
}

function pickState(rand: () => number, category: string): string {
  const r = rand();
  if (category === 'ICU') {
    if (r < 0.35) return 'AVAILABLE';
    if (r < 0.7) return 'OCCUPIED';
    if (r < 0.82) return 'AWAITING_CLEANING';
    if (r < 0.92) return 'RESERVED';
    return 'UNAVAILABLE';
  }
  if (r < 0.45) return 'AVAILABLE';
  if (r < 0.75) return 'OCCUPIED';
  if (r < 0.85) return 'AWAITING_CLEANING';
  if (r < 0.93) return 'RESERVED';
  return 'UNAVAILABLE';
}

async function main() {
  console.log('Seeding MEDASTER demo data...');

  // --- Users -----------------------------------------------------------------
  const adminPassword = await hash(DEMO_PASSWORD);

  const platformAdmin = await prisma.user.upsert({
    where: { email: 'admin@medaster.demo' },
    update: {},
    create: {
      email: 'admin@medaster.demo',
      phone: '+919000000001',
      passwordHash: adminPassword,
      role: 'PLATFORM_ADMIN',
      isEmailVerified: true,
      isPhoneVerified: true,
      profile: { create: { fullName: 'MEDASTER Platform Admin' } },
    },
  });

  const hospitalAdmin = await prisma.user.upsert({
    where: { email: 'hospital@medaster.demo' },
    update: {},
    create: {
      email: 'hospital@medaster.demo',
      phone: '+919000000002',
      passwordHash: adminPassword,
      role: 'HOSPITAL_ADMIN',
      isEmailVerified: true,
      profile: { create: { fullName: 'Demo Hospital Admin' } },
    },
  });

  const bloodBankAdmin = await prisma.user.upsert({
    where: { email: 'bloodbank@medaster.demo' },
    update: {},
    create: {
      email: 'bloodbank@medaster.demo',
      phone: '+919000000003',
      passwordHash: adminPassword,
      role: 'BLOOD_BANK_ADMIN',
      isEmailVerified: true,
      profile: { create: { fullName: 'Demo Blood Bank Admin' } },
    },
  });

  const patient = await prisma.user.upsert({
    where: { email: 'patient@medaster.demo' },
    update: {},
    create: {
      email: 'patient@medaster.demo',
      phone: '+919000000004',
      passwordHash: adminPassword,
      role: 'PATIENT',
      isEmailVerified: true,
      isPhoneVerified: true,
      profile: {
        create: {
          fullName: 'Demo Patient',
          city: 'Mumbai',
          latitude: 19.076,
          longitude: 72.8777,
          preferredLanguage: 'en',
        },
      },
    },
  });

  // --- Demo emergency profile -----------------------------------------------
  // Gives the one-click Hackathon Demo a working SOS flow. Alerts are recorded
  // as SIMULATED (the console SMS provider can never deliver) and never reach a
  // real recipient.
  const demoEmergencyProfile = await prisma.emergencyProfile.upsert({
    where: { userId: patient.id },
    update: { featureEnabled: true, setupCompletedAt: new Date() },
    create: {
      userId: patient.id,
      fullName: 'Demo Patient',
      mobileNumber: '+919000000004',
      alertLanguage: 'en',
      alertMessage:
        'MEDASTER demo alert — this is a simulation and is never sent to a real recipient.',
      sensitivity: 'MEDIUM',
      locationPermissionGranted: true,
      featureEnabled: true,
      setupCompletedAt: new Date(),
    },
  });

  const demoContactCount = await prisma.emergencyContact.count({
    where: { emergencyProfileId: demoEmergencyProfile.id },
  });
  if (demoContactCount === 0) {
    await prisma.emergencyContact.createMany({
      data: [
        {
          emergencyProfileId: demoEmergencyProfile.id,
          name: 'Demo Contact — Aarti',
          phone: '+919000000101',
          relationship: 'Sister',
          isVerified: true,
          priority: 1,
        },
        {
          emergencyProfileId: demoEmergencyProfile.id,
          name: 'Demo Contact — Rohan',
          phone: '+919000000102',
          relationship: 'Friend',
          isVerified: true,
          priority: 2,
        },
      ],
    });
  }

  // --- Hospitals + wards + beds ---------------------------------------------
  for (const [index, hospital] of HOSPITALS.entries()) {
    const existing = await prisma.hospital.findFirst({ where: { name: hospital.name } });
    const record =
      existing ??
      (await prisma.hospital.create({
        data: {
          name: hospital.name,
          registrationNumber: `DEMO-REG-${1000 + index}`,
          phone: hospital.phone,
          emergencyPhone: hospital.emergencyPhone ?? null,
          email: hospital.email ?? null,
          addressLine: hospital.addressLine,
          city: hospital.city,
          state: hospital.state,
          postcode: hospital.postcode,
          country: 'India',
          latitude: hospital.lat,
          longitude: hospital.lng,
          verificationStatus: 'PENDING',
          isDemo: true,
          hasLiveBedIntegration: hospital.liveConnected,
          bedIntegrationStatus: hospital.liveConnected ? 'CONNECTED' : 'NOT_CONNECTED',
          lastSyncedAt: hospital.liveConnected ? new Date() : null,
          adminUserId: index === 0 ? hospitalAdmin.id : null,
        },
      }));

    if (index === 0) {
      await prisma.hospitalStaff.upsert({
        where: { hospitalId_userId: { hospitalId: record.id, userId: hospitalAdmin.id } },
        update: {},
        create: { hospitalId: record.id, userId: hospitalAdmin.id, role: 'ADMIN' },
      });
    }

    const rand = seededRandom(1000 + index * 37);
    for (const ward of WARD_TEMPLATE) {
      const existingWard = await prisma.hospitalWard.findFirst({
        where: { hospitalId: record.id, name: ward.name },
      });
      const wardRecord =
        existingWard ??
        (await prisma.hospitalWard.create({
          data: { hospitalId: record.id, name: ward.name, category: ward.category, floor: '1' },
        }));

      const existingBedCount = await prisma.hospitalBed.count({ where: { wardId: wardRecord.id } });
      if (existingBedCount === 0) {
        const bedData: Prisma.HospitalBedCreateManyInput[] = [];
        for (let i = 1; i <= ward.total; i += 1) {
          bedData.push({
            hospitalId: record.id,
            wardId: wardRecord.id,
            label: `${ward.bedPrefix}-${String(i).padStart(2, '0')}`,
            category: ward.category,
            state: pickState(rand, ward.category),
            source: hospital.liveConnected ? 'HIS' : 'DEMO',
            confidence: hospital.liveConnected ? 1 : null,
            lastUpdatedAt: new Date(Date.now() - Math.floor(rand() * 90) * 60_000),
          });
        }
        await prisma.hospitalBed.createMany({ data: bedData });
      }
    }

    if (hospital.liveConnected) {
      const hasIntegration = await prisma.hospitalIntegration.findFirst({
        where: { hospitalId: record.id, kind: 'HIS' },
      });
      if (!hasIntegration) {
        await prisma.hospitalIntegration.create({
          data: {
            hospitalId: record.id,
            kind: 'HIS',
            label: 'Demo HIS/ADT feed',
            status: 'CONNECTED',
            endpointUrl: 'https://demo-his.invalid/adt',
            lastSyncAt: new Date(),
          },
        });
      }
    }
  }

  // --- Blood banks + inventory ----------------------------------------------
  for (const [index, bank] of BLOOD_BANKS.entries()) {
    const existing = await prisma.bloodBank.findFirst({ where: { name: bank.name } });
    const record =
      existing ??
      (await prisma.bloodBank.create({
        data: {
          name: bank.name,
          licenseNumber: `DEMO-LIC-${2000 + index}`,
          phone: bank.phone,
          email: `demo${index}@bloodbank.invalid`,
          addressLine: bank.addressLine,
          city: bank.city,
          state: bank.state,
          postcode: bank.postcode,
          country: 'India',
          latitude: bank.lat,
          longitude: bank.lng,
          openingHours: '24x7',
          verificationStatus: 'PENDING',
          isDemo: true,
        },
      }));

    await prisma.bloodBankAdmin.upsert({
      where: { bloodBankId_userId: { bloodBankId: record.id, userId: bloodBankAdmin.id } },
      update: {},
      create: { bloodBankId: record.id, userId: bloodBankAdmin.id },
    });

    const rand = seededRandom(5000 + index * 53);
    for (const group of BLOOD_GROUPS) {
      for (const component of BLOOD_COMPONENTS) {
        const units = Math.floor(rand() * 24);
        const reserved = Math.floor(rand() * Math.min(3, units));
        const freshMinutes = Math.floor(rand() * 150);
        await prisma.bloodInventory.upsert({
          where: { bloodBankId_bloodGroup_component: { bloodBankId: record.id, bloodGroup: group, component } },
          update: {},
          create: {
            bloodBankId: record.id,
            bloodGroup: group,
            component,
            unitsAvailable: units,
            reservedUnits: reserved,
            stockStatus: units - reserved <= 0 ? 'OUT_OF_STOCK' : units - reserved <= 3 ? 'LOW' : 'AVAILABLE',
            source: 'DEMO',
            verificationStatus: 'PENDING',
            lastUpdatedAt: new Date(Date.now() - freshMinutes * 60_000),
            expiresAt: new Date(Date.now() + 30 * 864e5),
          },
        });
      }
    }
  }

  // --- Demo donor ------------------------------------------------------------
  await prisma.bloodDonor.upsert({
    where: { userId: patient.id },
    update: {},
    create: {
      userId: patient.id,
      name: 'Demo Patient',
      phone: '+919000000004',
      bloodGroup: 'O+',
      city: 'Mumbai',
      latitude: 19.076,
      longitude: 72.8777,
      isAvailable: true,
      consentGiven: true,
      verificationStatus: 'PENDING',
    },
  });

  // --- Doctor Near You (demo, labelled) --------------------------------------
  const doctorUser = await prisma.user.upsert({
    where: { email: 'doctor@medaster.demo' },
    update: {},
    create: {
      email: 'doctor@medaster.demo',
      phone: '+919000000005',
      passwordHash: adminPassword,
      role: 'DOCTOR',
      isEmailVerified: true,
      isPhoneVerified: true,
      profile: { create: { fullName: 'DEMO Dr. Ananya Sharma' } },
    },
  });

  const existingDoctor = await prisma.doctor.findUnique({ where: { userId: doctorUser.id } });
  const doctor =
    existingDoctor ??
    (await prisma.doctor.create({
      data: {
        userId: doctorUser.id,
        fullName: 'DEMO Dr. Ananya Sharma',
        registrationNumber: null,
        registrationCouncil: 'DEMO Medical Council',
        registrationVerified: false,
        qualificationsJson: JSON.stringify([
          { degree: 'MBBS', institution: 'Demo Medical College', year: 2012 },
          { degree: 'MD (General Medicine)', institution: 'Demo Medical College', year: 2016 },
        ]),
        specialitiesJson: JSON.stringify(['General Medicine', 'Internal Medicine']),
        yearsExperience: 11,
        languagesJson: JSON.stringify(['English', 'Hindi', 'Marathi']),
        bio: 'Sample doctor profile used for the labelled MEDASTER demo. Not a real practitioner.',
        clinicName: 'DEMO Wellness Clinic',
        addressLine: 'Demo Plaza, Andheri West',
        city: 'Mumbai',
        state: 'Maharashtra',
        postcode: '400053',
        latitude: 19.1197,
        longitude: 72.8464,
        phone: '+919000000005',
        consultationFee: 500,
        currency: 'INR',
        dataSource: 'PLATFORM',
        verificationStatus: 'UNVERIFIED',
        isDemo: true,
        isAcceptingAppointments: true,
      },
    }));

  const existingSlots = await prisma.doctorAvailability.count({ where: { doctorId: doctor.id } });
  if (existingSlots === 0) {
    for (const dayOfWeek of [1, 2, 3, 4, 5]) {
      await prisma.doctorAvailability.create({
        data: {
          doctorId: doctor.id,
          dayOfWeek,
          startTime: '10:00',
          endTime: '13:00',
          slotMinutes: 15,
          mode: 'IN_PERSON',
          source: 'DOCTOR_PROVIDED',
          lastConfirmedAt: new Date(),
        },
      });
    }
  }

  // --- Smart Diagnostic Finder (demo, labelled) ------------------------------
  const labAdmin = await prisma.user.upsert({
    where: { email: 'lab@medaster.demo' },
    update: {},
    create: {
      email: 'lab@medaster.demo',
      phone: '+919000000006',
      passwordHash: adminPassword,
      role: 'DIAGNOSTIC_ADMIN',
      isEmailVerified: true,
      profile: { create: { fullName: 'DEMO Diagnostic Lab Admin' } },
    },
  });

  const existingLab = await prisma.diagnosticLab.findFirst({ where: { ownerUserId: labAdmin.id } });
  const lab =
    existingLab ??
    (await prisma.diagnosticLab.create({
      data: {
        name: 'DEMO Diagnostics & Pathology',
        ownerUserId: labAdmin.id,
        addressLine: 'Demo Medical Centre, Bandra East',
        city: 'Mumbai',
        state: 'Maharashtra',
        postcode: '400051',
        latitude: 19.0607,
        longitude: 72.8468,
        phone: '+919000000006',
        email: 'lab@medaster.demo',
        homeCollectionAvailable: true,
        homeCollectionFee: 150,
        accreditationsJson: JSON.stringify(['NABL (demo)']),
        dataSource: 'PLATFORM',
        verificationStatus: 'PENDING',
        isDemo: true,
      },
    }));

  const DEMO_TESTS: { name: string; category: string; sampleType: string; fasting: boolean; tat: number; price: number }[] = [
    { name: 'Complete Blood Count (CBC)', category: 'Haematology', sampleType: 'Blood', fasting: false, tat: 12, price: 350 },
    { name: 'Lipid Profile', category: 'Biochemistry', sampleType: 'Blood', fasting: true, tat: 24, price: 700 },
    { name: 'HbA1c (Glycated Haemoglobin)', category: 'Biochemistry', sampleType: 'Blood', fasting: false, tat: 24, price: 550 },
    { name: 'Thyroid Profile (T3, T4, TSH)', category: 'Hormones', sampleType: 'Blood', fasting: true, tat: 24, price: 800 },
  ];

  for (const test of DEMO_TESTS) {
    const slug = test.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const existing = await prisma.diagnosticTest.findFirst({ where: { labId: lab.id, slug } });
    const record =
      existing ??
      (await prisma.diagnosticTest.create({
        data: {
          labId: lab.id,
          name: test.name,
          slug,
          category: test.category,
          sampleType: test.sampleType,
          fastingRequired: test.fasting,
          reportTatHours: test.tat,
          dataSource: 'PLATFORM',
          verificationStatus: 'UNVERIFIED',
          isDemo: true,
        },
      }));

    await prisma.providerTestPrice.upsert({
      where: { labId_testId: { labId: lab.id, testId: record.id } },
      update: {},
      create: {
        labId: lab.id,
        testId: record.id,
        amount: test.price,
        currency: 'INR',
        source: 'DEMO_CATALOG',
        capturedAt: new Date(),
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
      },
    });
  }

  // --- Welcome notification --------------------------------------------------
  await prisma.notification.create({
    data: {
      userId: patient.id,
      title: 'Welcome to MEDASTER',
      body: 'You are signed in to the MEDASTER demo environment. All facilities prefixed with "DEMO" are sample data.',
      channel: 'IN_APP',
      status: 'DELIVERED',
    },
  });

  console.log('Seed complete.');
  console.log('Demo accounts (password: %s):', DEMO_PASSWORD);
  console.log('  Platform admin : admin@medaster.demo');
  console.log('  Hospital admin : hospital@medaster.demo');
  console.log('  Blood bank     : bloodbank@medaster.demo');
  console.log('  Doctor         : doctor@medaster.demo');
  console.log('  Diagnostic lab : lab@medaster.demo');
  console.log('  Patient        : patient@medaster.demo');
  console.log('  (platform admin id: %s)', platformAdmin.id);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
