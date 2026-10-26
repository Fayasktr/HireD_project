/**
 * ==============================================================================
 * Admin Drivers Governance Desk — Comprehensive Test Seed Script
 * File: backend/seed/seed-admin-drivers.ts
 *
 * Populates realistic, test-ready fixtures across all 5 Driver Governance User Stories:
 * - ADM-007 (US-018): Walk-in Registration
 * - ADM-008 (US-019): KYC Document Review (Pending Review with 6 slots)
 * - ADM-009 (US-020): Driver Account Suspension Desk
 * - ADM-010 (US-022): Trip Reassignment Alert on Suspension (Active with Assigned Trips)
 * - ADM-011 (US-023): Driver Directory Search, Multi-Filter & Pagination Desk
 * ==============================================================================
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
  Role,
  UserStatus,
  DriverVehicleCapability,
  DriverFuelCapability,
  DriverGearCapability,
} from '@prisma/client';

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

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Admin driver seed requires NODE_ENV=development.');
  }

  console.log('========================================================================');
  console.log('Seeding Admin Driver Governance Test Fixtures (ADM-007 to ADM-011)...');
  console.log('========================================================================');

  const adminPasswordHash = await argon2.hash(process.env.SEED_ADMIN_PASSWORD ?? defaultAdminSeedPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
  const driverPasswordHash = await argon2.hash(process.env.SEED_DRIVER_PASSWORD ?? defaultDriverSeedPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  // 1. Ensure Operations Admin user exists for authentication
  const adminEmail = 'admin@seed.hired.local';
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    },
  });
  console.log(`[AUTH] Admin User Verified: ${adminUser.email} (Role: ${adminUser.role})`);

  // 2. Scenario 1: Walk-In Driver (PENDING_ONBOARDING, 0 documents)
  const walkInDriver = await prisma.driver.upsert({
    where: { driverCode: 'DRV-WALKIN-001' },
    update: { status: DriverStatus.PENDING_ONBOARDING, passwordHash: driverPasswordHash },
    create: {
      driverCode: 'DRV-WALKIN-001',
      fullName: 'Vikramaditya Varma',
      email: 'vikram.varma@seed.hired.local',
      phone: '+919876500001',
      passwordHash: driverPasswordHash,
      district: 'Ernakulam',
      pincode: '682001',
      locality: 'Marine Drive',
      ...driverCapabilitiesFromLabel('Tata Ace'),
      status: DriverStatus.PENDING_ONBOARDING,
    },
  });

  // 3. Scenario 2: KYC Review Candidate (PENDING_REVIEW, all 6 slots uploaded & ready for admin review)
  const kycReviewDriver = await prisma.driver.upsert({
    where: { driverCode: 'DRV-KYC-REVIEW-001' },
    update: { status: DriverStatus.PENDING_REVIEW, passwordHash: driverPasswordHash },
    create: {
      driverCode: 'DRV-KYC-REVIEW-001',
      fullName: 'Aarav Nair',
      email: 'aarav.nair@seed.hired.local',
      phone: '+919876500002',
      passwordHash: driverPasswordHash,
      district: 'Ernakulam',
      pincode: '682030',
      locality: 'Kaloor',
      ...driverCapabilitiesFromLabel('Tata Ace'),
      status: DriverStatus.PENDING_REVIEW,
    },
  });

  const kycSlots: Array<{ type: DriverDocumentType; side: DriverDocumentSide; filename: string }> = [
    { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE, filename: 'police_clearance_certificate.pdf' },
    { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE, filename: 'pan_card_front.jpg' },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT, filename: 'aadhaar_front.jpg' },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK, filename: 'aadhaar_back.jpg' },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT, filename: 'driving_licence_front.jpg' },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK, filename: 'driving_licence_back.jpg' },
  ];

  for (const slot of kycSlots) {
    await prisma.driverDocument.upsert({
      where: {
        driverId_documentType_side: {
          driverId: kycReviewDriver.id,
          documentType: slot.type,
          side: slot.side,
        },
      },
      update: {
        status: DriverDocumentStatus.PENDING_REVIEW,
        rejectionReason: null,
      },
      create: {
        driverId: kycReviewDriver.id,
        documentType: slot.type,
        side: slot.side,
        objectKey: `seed/documents/${kycReviewDriver.driverCode}/${slot.type}_${slot.side}.pdf`,
        originalFileName: slot.filename,
        contentType: slot.filename.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
        sizeBytes: 154200,
        status: DriverDocumentStatus.PENDING_REVIEW,
        submittedAt: new Date(Date.now() - 3600000 * 2), // 2 hours ago
      },
    });
  }

  // 4. Scenario 3: Suspension & Trip Reassignment Alert Candidate (ACTIVE with upcoming ASSIGNED trips)
  const alertDriver = await prisma.driver.upsert({
    where: { driverCode: 'DRV-SUSPEND-ALERT-001' },
    update: { status: DriverStatus.ACTIVE, passwordHash: driverPasswordHash },
    create: {
      driverCode: 'DRV-SUSPEND-ALERT-001',
      fullName: 'Mohammed Faisal',
      email: 'faisal.m@seed.hired.local',
      phone: '+919876500003',
      passwordHash: driverPasswordHash,
      district: 'Bengaluru Urban',
      pincode: '560001',
      locality: 'Shivajinagar',
      ...driverCapabilitiesFromLabel('Pickup'),
      status: DriverStatus.ACTIVE,
    },
  });

  // Approve all 6 slots for this driver
  for (const slot of kycSlots) {
    await prisma.driverDocument.upsert({
      where: {
        driverId_documentType_side: {
          driverId: alertDriver.id,
          documentType: slot.type,
          side: slot.side,
        },
      },
      update: { status: DriverDocumentStatus.APPROVED },
      create: {
        driverId: alertDriver.id,
        documentType: slot.type,
        side: slot.side,
        objectKey: `seed/documents/${alertDriver.driverCode}/${slot.type}_${slot.side}.pdf`,
        status: DriverDocumentStatus.APPROVED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
      },
    });
  }

  // Seed 2 active refresh tokens for alertDriver to test session revocation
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

  // Seed 2 upcoming ASSIGNED trips for alertDriver
  await prisma.trip.upsert({
    where: { code: 'TRP-ASSIGNED-SEED-01' },
    update: { driverId: alertDriver.id, status: TripStatus.ASSIGNED },
    create: {
      code: 'TRP-ASSIGNED-SEED-01',
      driverId: alertDriver.id,
      status: TripStatus.ASSIGNED,
      scheduledAt: new Date(Date.now() + 3600000 * 4), // 4 hours in future
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      destinationLatitude: 12.9352,
      destinationLongitude: 77.6245,
      pickupAddress: 'Majestic Bus Stand, Bengaluru',
      dropAddress: 'Koramangala 4th Block, Bengaluru',
      company: 'Amazon Seller Logistics',
      vehicleNeeded: 'Pickup',
      distanceKm: 12.5,
      etaMinutes: 35,
      contactName: 'Sanjay Gupta',
      contactPhone: '+919876543201',
      contactCompanyLabel: 'Amazon Hub Koramangala',
    },
  });

  await prisma.trip.upsert({
    where: { code: 'TRP-ASSIGNED-SEED-02' },
    update: { driverId: alertDriver.id, status: TripStatus.ASSIGNED },
    create: {
      code: 'TRP-ASSIGNED-SEED-02',
      driverId: alertDriver.id,
      status: TripStatus.ASSIGNED,
      scheduledAt: new Date(Date.now() + 3600000 * 12), // 12 hours in future
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      destinationLatitude: 12.8452,
      destinationLongitude: 77.6602,
      pickupAddress: 'Yeshwanthpur Wholesale Market, Bengaluru',
      dropAddress: 'Electronic City Phase 1, Bengaluru',
      company: 'Flipkart India Wholesale',
      vehicleNeeded: 'Pickup',
      distanceKm: 28.0,
      etaMinutes: 65,
      contactName: 'Deepak Verma',
      contactPhone: '+919876543202',
      contactCompanyLabel: 'Flipkart EC Warehouse',
    },
  });

  // 5. Scenario 4: Ongoing Trip Immunity Guard (ACTIVE with in-transit ONGOING trip)
  const inTransitDriver = await prisma.driver.upsert({
    where: { driverCode: 'DRV-INTRANSIT-001' },
    update: { status: DriverStatus.ACTIVE, passwordHash: driverPasswordHash },
    create: {
      driverCode: 'DRV-INTRANSIT-001',
      fullName: 'Pradeep Chacko',
      email: 'pradeep.c@seed.hired.local',
      phone: '+919876500004',
      passwordHash: driverPasswordHash,
      district: 'Kozhikode',
      pincode: '673001',
      locality: 'Mananchira',
      ...driverCapabilitiesFromLabel('Sedan'),
      status: DriverStatus.ACTIVE,
    },
  });

  // Approve all 6 slots for inTransitDriver
  for (const slot of kycSlots) {
    await prisma.driverDocument.upsert({
      where: {
        driverId_documentType_side: {
          driverId: inTransitDriver.id,
          documentType: slot.type,
          side: slot.side,
        },
      },
      update: { status: DriverDocumentStatus.APPROVED },
      create: {
        driverId: inTransitDriver.id,
        documentType: slot.type,
        side: slot.side,
        objectKey: `seed/documents/${inTransitDriver.driverCode}/${slot.type}_${slot.side}.pdf`,
        status: DriverDocumentStatus.APPROVED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
      },
    });
  }

  // Seed active ONGOING trip for inTransitDriver
  await prisma.trip.upsert({
    where: { code: 'TRP-ONGOING-SEED-01' },
    update: { driverId: inTransitDriver.id, status: TripStatus.ONGOING },
    create: {
      code: 'TRP-ONGOING-SEED-01',
      driverId: inTransitDriver.id,
      status: TripStatus.ONGOING,
      scheduledAt: new Date(Date.now() - 3600000), // started 1 hour ago
      pickupLatitude: 11.2588,
      pickupLongitude: 75.7804,
      destinationLatitude: 11.8745,
      destinationLongitude: 75.3704,
      pickupAddress: 'Calicut Railway Station, Kozhikode',
      dropAddress: 'Kannur Old Town Port, Kannur',
      company: 'Kerala Express Freight',
      vehicleNeeded: 'Sedan',
      distanceKm: 88.0,
      etaMinutes: 120,
      contactName: 'Anil Kumar',
      contactPhone: '+919876543203',
      contactCompanyLabel: 'Kannur Receiving Hub',
    },
  });

  // 6. Scenario 5: Reactivation Candidate (SUSPENDED with 6 approved KYC slots)
  const suspendedDriver = await prisma.driver.upsert({
    where: { driverCode: 'DRV-SUSPENDED-001' },
    update: { status: DriverStatus.SUSPENDED, passwordHash: driverPasswordHash },
    create: {
      driverCode: 'DRV-SUSPENDED-001',
      fullName: 'Manoj Pillai',
      email: 'manoj.p@seed.hired.local',
      phone: '+919876500005',
      passwordHash: driverPasswordHash,
      district: 'Thiruvananthapuram',
      pincode: '695001',
      locality: 'Pattom',
      ...driverCapabilitiesFromLabel('Mini Truck'),
      status: DriverStatus.SUSPENDED,
    },
  });

  for (const slot of kycSlots) {
    await prisma.driverDocument.upsert({
      where: {
        driverId_documentType_side: {
          driverId: suspendedDriver.id,
          documentType: slot.type,
          side: slot.side,
        },
      },
      update: { status: DriverDocumentStatus.APPROVED },
      create: {
        driverId: suspendedDriver.id,
        documentType: slot.type,
        side: slot.side,
        objectKey: `seed/documents/${suspendedDriver.driverCode}/${slot.type}_${slot.side}.pdf`,
        status: DriverDocumentStatus.APPROVED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
      },
    });
  }

  // 7. Scenario 6: Additional Directory Query Candidates for Multi-Filter Testing
  const directoryCandidates = [
    {
      code: 'DRV-DIR-SEED-001',
      name: 'Rohan Sharma',
      email: 'rohan.s@seed.hired.local',
      phone: '+919876500006',
      district: 'Bengaluru Urban',
      vehicleType: '3 Wheeler',
      vehicleNumber: 'KA03JK6006',
      status: DriverStatus.ACTIVE,
    },
    {
      code: 'DRV-DIR-SEED-002',
      name: 'Kavita Menon',
      email: 'kavita.m@seed.hired.local',
      phone: '+919876500007',
      district: 'Ernakulam',
      vehicleType: 'Sedan',
      vehicleNumber: 'KL07LM7007',
      status: DriverStatus.ACTIVE,
    },
    {
      code: 'DRV-DIR-SEED-003',
      name: 'Anand George',
      email: 'anand.g@seed.hired.local',
      phone: '+919876500008',
      district: 'Kozhikode',
      vehicleType: 'Tata Ace',
      vehicleNumber: 'KL11NO8008',
      status: DriverStatus.PENDING_REVIEW,
    },
  ];

  for (const c of directoryCandidates) {
    await prisma.driver.upsert({
      where: { driverCode: c.code },
      update: { status: c.status, passwordHash: driverPasswordHash },
      create: {
        driverCode: c.code,
        fullName: c.name,
        email: c.email,
        phone: c.phone,
        passwordHash: driverPasswordHash,
        district: c.district,
        pincode: '682001',
        locality: 'Central Hub',
        ...driverCapabilitiesFromLabel(c.vehicleType),
        status: c.status,
      },
    });
  }

  console.log('========================================================================');
  console.log('Driver Governance Seed Data Successfully Applied');
  console.log('========================================================================');
  console.table([
    {
      Scenario: 'Walk-In Registration (ADM-007)',
      DriverCode: walkInDriver.driverCode,
      DriverId: walkInDriver.id,
      FullName: walkInDriver.fullName,
      Status: walkInDriver.status,
      TestObjective: 'Verify PENDING_ONBOARDING state with 0 uploaded documents',
    },
    {
      Scenario: 'KYC Document Desk (ADM-008)',
      DriverCode: kycReviewDriver.driverCode,
      DriverId: kycReviewDriver.id,
      FullName: kycReviewDriver.fullName,
      Status: kycReviewDriver.status,
      TestObjective: 'Inspect GET /:id/documents and approve all 6 slots via PATCH to auto-promote to ACTIVE',
    },
    {
      Scenario: 'Suspension & Reassign Alert (ADM-010)',
      DriverCode: alertDriver.driverCode,
      DriverId: alertDriver.id,
      FullName: alertDriver.fullName,
      Status: alertDriver.status,
      TestObjective: 'Suspend via POST /:id/suspend; returns 2 upcoming assigned trips in impactedUpcomingTrips',
    },
    {
      Scenario: 'Ongoing Trip Immunity Guard (ADM-010)',
      DriverCode: inTransitDriver.driverCode,
      DriverId: inTransitDriver.id,
      FullName: inTransitDriver.fullName,
      Status: inTransitDriver.status,
      TestObjective: 'Attempt POST /:id/suspend; strictly blocked with 400 Bad Request (Trip ONGOING)',
    },
    {
      Scenario: '1-Click Reactivation (ADM-010)',
      DriverCode: suspendedDriver.driverCode,
      DriverId: suspendedDriver.id,
      FullName: suspendedDriver.fullName,
      Status: suspendedDriver.status,
      TestObjective: 'Reactivate via POST /:id/activate; transitions SUSPENDED -> ACTIVE',
    },
  ]);

  console.log('\n--- Directory Search & Filter Candidates (ADM-011) ---');
  console.log('Query: GET /api/v1/admin/drivers?page=1&limit=10&status=ACTIVE&district=Ernakulam');
  console.log('========================================================================\n');
}

main()
  .catch((err) => {
    console.error('[SEED ERROR]', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
