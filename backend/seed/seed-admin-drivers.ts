/**
 * Admin Drivers Governance Desk — Test Seed Script
 * Updated for normalized users + driver profiles + split trips.
 */

import argon2 from 'argon2';
import dotenv from 'dotenv';
import {
  PrismaClient,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  TripStatus,
  AdminRole,
  DriverVehicleCapability,
  DriverFuelCapability,
  DriverGearCapability,
} from '@prisma/client';
import { ensureAdminUser, ensureDriverProfile, ensureSimpleTrip } from './seed-helpers.js';

function driverCapabilitiesFromLabel(vehicleLabel: string): {
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
} {
  const lower = vehicleLabel.toLowerCase();
  let vehicleTypes: DriverVehicleCapability[] = [DriverVehicleCapability.PICKUP];
  if (lower.includes('sedan') || lower.includes('car')) {
    vehicleTypes = [DriverVehicleCapability.CAR];
  } else if (lower.includes('van') || lower.includes('3 wheeler')) {
    vehicleTypes = [DriverVehicleCapability.VAN];
  } else if (lower.includes('traveller')) {
    vehicleTypes = [DriverVehicleCapability.TRAVELLER];
  }
  return {
    vehicleTypes,
    fuelTypes: [DriverFuelCapability.FUEL],
    gearTypes: [DriverGearCapability.MANUAL],
  };
}

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const defaultDriverSeedPassword = 'DummySeed@20226';
const defaultAdminSeedPassword = 'DummySeed@2026';

const kycSlots: Array<{ type: DriverDocumentType; side: DriverDocumentSide; filename: string }> = [
  { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE, filename: 'police_clearance_certificate.pdf' },
  { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE, filename: 'pan_card_front.jpg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT, filename: 'aadhaar_front.jpg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK, filename: 'aadhaar_back.jpg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT, filename: 'driving_licence_front.jpg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK, filename: 'driving_licence_back.jpg' },
];

async function seedDocuments(
  driverId: string,
  driverCode: string,
  status: DriverDocumentStatus,
) {
  for (const slot of kycSlots) {
    await prisma.driverDocument.upsert({
      where: {
        driverId_documentType_side: {
          driverId,
          documentType: slot.type,
          side: slot.side,
        },
      },
      update: { status, rejectionReason: null },
      create: {
        driverId,
        documentType: slot.type,
        side: slot.side,
        objectKey: `seed/documents/${driverCode}/${slot.type}_${slot.side}.pdf`,
        originalFileName: slot.filename,
        contentType: slot.filename.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
        sizeBytes: 154200,
        status,
        submittedAt: new Date(),
        reviewedAt: status === DriverDocumentStatus.APPROVED ? new Date() : null,
      },
    });
  }
}

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Admin driver seed requires NODE_ENV=development.');
  }

  console.log('Seeding Admin Driver Governance Test Fixtures...');

  const adminPasswordHash = await argon2.hash(process.env.SEED_ADMIN_PASSWORD ?? defaultAdminSeedPassword, {
    type: argon2.argon2id,
  });
  const driverPasswordHash = await argon2.hash(process.env.SEED_DRIVER_PASSWORD ?? defaultDriverSeedPassword, {
    type: argon2.argon2id,
  });

  const adminUser = await ensureAdminUser(
    prisma,
    'admin@seed.hired.local',
    adminPasswordHash,
    AdminRole.SUPER_ADMIN,
  );
  console.log(`[AUTH] Admin User Verified: ${adminUser.email}`);

  const walkInDriver = await ensureDriverProfile(prisma, {
    driverCode: 'DRV-WALKIN-001',
    email: 'vikram.varma@seed.hired.local',
    phone: '+919876500001',
    fullName: 'Vikramaditya Varma',
    passwordHash: driverPasswordHash,
    zone: 'Ernakulam',
    pincode: '682001',
    locality: 'Marine Drive',
    ...driverCapabilitiesFromLabel('Tata Ace'),
    status: DriverStatus.PENDING_ONBOARDING,
  });

  const kycReviewDriver = await ensureDriverProfile(prisma, {
    driverCode: 'DRV-KYC-REVIEW-001',
    email: 'aarav.nair@seed.hired.local',
    phone: '+919876500002',
    fullName: 'Aarav Nair',
    passwordHash: driverPasswordHash,
    zone: 'Ernakulam',
    pincode: '682030',
    locality: 'Kaloor',
    ...driverCapabilitiesFromLabel('Tata Ace'),
    status: DriverStatus.PENDING_REVIEW,
  });
  await seedDocuments(kycReviewDriver.id, kycReviewDriver.driverCode, DriverDocumentStatus.PENDING_REVIEW);

  const alertDriver = await ensureDriverProfile(prisma, {
    driverCode: 'DRV-SUSPEND-ALERT-001',
    email: 'faisal.m@seed.hired.local',
    phone: '+919876500003',
    fullName: 'Mohammed Faisal',
    passwordHash: driverPasswordHash,
    zone: 'Bengaluru Urban',
    pincode: '560001',
    locality: 'Shivajinagar',
    ...driverCapabilitiesFromLabel('Pickup'),
    status: DriverStatus.ACTIVE,
  });
  await seedDocuments(alertDriver.id, alertDriver.driverCode, DriverDocumentStatus.APPROVED);

  await prisma.driverRefreshToken.upsert({
    where: { tokenHash: 'token_hash_seed_alert_driver_session_1' },
    update: { isRevoked: false },
    create: {
      driverId: alertDriver.id,
      tokenHash: 'token_hash_seed_alert_driver_session_1',
      isRevoked: false,
      expiresAt: new Date(Date.now() + 86400000 * 7),
    },
  });
  await prisma.driverRefreshToken.upsert({
    where: { tokenHash: 'token_hash_seed_alert_driver_session_2' },
    update: { isRevoked: false },
    create: {
      driverId: alertDriver.id,
      tokenHash: 'token_hash_seed_alert_driver_session_2',
      isRevoked: false,
      expiresAt: new Date(Date.now() + 86400000 * 7),
    },
  });

  // seed sample approved leave dates for availability testing
  await prisma.leaveRequest.deleteMany({ where: { driverId: alertDriver.id } });
  await prisma.leaveRequest.createMany({
    data: [
      {
        driverId: alertDriver.id,
        forDate: new Date('2026-11-05T00:00:00.000Z'),
        responseStatus: 'NO',
        requestStatus: 'APPROVED',
      },
      {
        driverId: alertDriver.id,
        forDate: new Date('2026-11-06T00:00:00.000Z'),
        responseStatus: 'NO',
        requestStatus: 'APPROVED',
      },
    ],
  });

  await ensureSimpleTrip(prisma, {
    code: 'TRP-ASSIGNED-SEED-01',
    driverId: alertDriver.id,
    status: TripStatus.ASSIGNED,
    scheduledAt: new Date(Date.now() + 3600000 * 4),
    company: 'Amazon Seller Logistics',
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 12.9352,
    destinationLongitude: 77.6245,
    pickupAddress: 'Majestic Bus Stand, Bengaluru',
    dropAddress: 'Koramangala 4th Block, Bengaluru',
    vehicleNeeded: 'Pickup',
    distanceKm: 12.5,
    etaMinutes: 35,
    contactName: 'Sanjay Gupta',
    contactPhone: '+919876543201',
    contactCompanyLabel: 'Amazon Hub Koramangala',
  });
  await ensureSimpleTrip(prisma, {
    code: 'TRP-ASSIGNED-SEED-02',
    driverId: alertDriver.id,
    status: TripStatus.ASSIGNED,
    scheduledAt: new Date(Date.now() + 3600000 * 12),
    company: 'Flipkart India Wholesale',
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 12.8452,
    destinationLongitude: 77.6602,
    pickupAddress: 'Yeshwanthpur Wholesale Market, Bengaluru',
    dropAddress: 'Electronic City Phase 1, Bengaluru',
    vehicleNeeded: 'Pickup',
    distanceKm: 28.0,
    etaMinutes: 65,
    contactName: 'Deepak Verma',
    contactPhone: '+919876543202',
    contactCompanyLabel: 'Flipkart EC Warehouse',
  });

  const inTransitDriver = await ensureDriverProfile(prisma, {
    driverCode: 'DRV-INTRANSIT-001',
    email: 'pradeep.c@seed.hired.local',
    phone: '+919876500004',
    fullName: 'Pradeep Chacko',
    passwordHash: driverPasswordHash,
    zone: 'Kozhikode',
    pincode: '673001',
    locality: 'Mananchira',
    ...driverCapabilitiesFromLabel('Sedan'),
    status: DriverStatus.ACTIVE,
  });
  await seedDocuments(inTransitDriver.id, inTransitDriver.driverCode, DriverDocumentStatus.APPROVED);
  await ensureSimpleTrip(prisma, {
    code: 'TRP-ONGOING-SEED-01',
    driverId: inTransitDriver.id,
    status: TripStatus.ONGOING,
    scheduledAt: new Date(Date.now() - 3600000),
    company: 'Kerala Express Freight',
    pickupLatitude: 11.2588,
    pickupLongitude: 75.7804,
    destinationLatitude: 11.8745,
    destinationLongitude: 75.3704,
    pickupAddress: 'Calicut Railway Station, Kozhikode',
    dropAddress: 'Kannur Old Town Port, Kannur',
    vehicleNeeded: 'Sedan',
    distanceKm: 88.0,
    etaMinutes: 120,
    contactName: 'Anil Kumar',
    contactPhone: '+919876543203',
    contactCompanyLabel: 'Kannur Receiving Hub',
  });

  const suspendedDriver = await ensureDriverProfile(prisma, {
    driverCode: 'DRV-SUSPENDED-001',
    email: 'manoj.p@seed.hired.local',
    phone: '+919876500005',
    fullName: 'Manoj Pillai',
    passwordHash: driverPasswordHash,
    zone: 'Thiruvananthapuram',
    pincode: '695001',
    locality: 'Pattom',
    ...driverCapabilitiesFromLabel('Mini Truck'),
    status: DriverStatus.SUSPENDED,
  });
  await seedDocuments(suspendedDriver.id, suspendedDriver.driverCode, DriverDocumentStatus.APPROVED);

  for (const c of [
    { code: 'DRV-DIR-SEED-001', name: 'Rohan Sharma', email: 'rohan.s@seed.hired.local', phone: '+919876500006', zone: 'Bengaluru Urban', vehicleType: '3 Wheeler', status: DriverStatus.ACTIVE },
    { code: 'DRV-DIR-SEED-002', name: 'Kavita Menon', email: 'kavita.m@seed.hired.local', phone: '+919876500007', zone: 'Ernakulam', vehicleType: 'Sedan', status: DriverStatus.ACTIVE },
    { code: 'DRV-DIR-SEED-003', name: 'Anand George', email: 'anand.g@seed.hired.local', phone: '+919876500008', zone: 'Kozhikode', vehicleType: 'Tata Ace', status: DriverStatus.PENDING_REVIEW },
  ]) {
    await ensureDriverProfile(prisma, {
      driverCode: c.code,
      email: c.email,
      phone: c.phone,
      fullName: c.name,
      passwordHash: driverPasswordHash,
      zone: c.zone,
      pincode: '682001',
      locality: 'Central Hub',
      ...driverCapabilitiesFromLabel(c.vehicleType),
      status: c.status,
    });
  }

  console.log('Driver Governance Seed Data Successfully Applied');
  console.table([
    { Scenario: 'Walk-In', DriverCode: walkInDriver.driverCode, Name: walkInDriver.user.fullName, Status: walkInDriver.status },
    { Scenario: 'KYC Review', DriverCode: kycReviewDriver.driverCode, Name: kycReviewDriver.user.fullName, Status: kycReviewDriver.status },
    { Scenario: 'Suspend Alert', DriverCode: alertDriver.driverCode, Name: alertDriver.user.fullName, Status: alertDriver.status },
    { Scenario: 'In-Transit', DriverCode: inTransitDriver.driverCode, Name: inTransitDriver.user.fullName, Status: inTransitDriver.status },
    { Scenario: 'Suspended', DriverCode: suspendedDriver.driverCode, Name: suspendedDriver.user.fullName, Status: suspendedDriver.status },
  ]);
}

main()
  .catch((err) => {
    console.error('[SEED ERROR]', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
