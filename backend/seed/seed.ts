// ==============================================================================
// Shared Development Database Seeder
// Seeds idempotent realistic data for local development & manual endpoint verification
// Matches normalized schema: users + role profiles, split orders/trips
// ==============================================================================

import {
  PrismaClient,
  AdminRole,
  UserStatus,
  DriverStatus,
  TripStatus,
  TripOutcome,
  TripClosedBy,
  TripPayoutStatus,
  OrderStatus,
  OrderSource,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  ConcernType,
  ConcernReason,
  ConcernStatus,
  TripExpenseType,
} from '@prisma/client';
import argon2 from 'argon2';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();

const demoDomain = 'seed.hired.local';
const demoCompanyName = 'Apex Freight Logistics';
const seedCompanyEmail = 'venkiteshns2001@gmail.com';
const defaultDriverSeedPassword = 'DummySeed@20226';
const defaultAdminSeedPassword = 'DummySeed@2026';
const defaultCompanyPassword = 'DummyCompany@2026';

function driverCode(n: number): string {
  return `DRV-${String(n).padStart(4, '0')}`;
}

function tripCode(n: number): string {
  return `TRP-${String(n).padStart(4, '0')}`;
}

function orderCode(n: number): string {
  return `ORD-${String(n).padStart(4, '0')}`;
}

async function ensureAdmin(email: string, role: AdminRole, passwordHash: string) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, status: UserStatus.ACTIVE },
    create: {
      email,
      passwordHash,
      status: UserStatus.ACTIVE,
      fullName: role === AdminRole.SUPER_ADMIN ? 'Seed Super Admin' : 'Seed Operations Admin',
    },
  });
  await prisma.admin.upsert({
    where: { userId: user.id },
    update: { role },
    create: { userId: user.id, role },
  });
  return user;
}

async function ensureCompanyAccount(input: {
  email: string;
  phone: string;
  companyName: string;
  contactPerson: string;
  address: string;
  notes: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  passwordHash: string;
}) {
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {
      passwordHash: input.passwordHash,
      phone: input.phone,
      fullName: input.contactPerson,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: input.email,
      phone: input.phone,
      fullName: input.contactPerson,
      passwordHash: input.passwordHash,
      status: UserStatus.ACTIVE,
    },
  });

  const existing = await prisma.company.findUnique({ where: { userId: user.id } });
  if (existing) {
    return prisma.company.update({
      where: { id: existing.id },
      data: {
        companyName: input.companyName,
        contactPerson: input.contactPerson,
        address: input.address,
        notes: input.notes,
        driverSplitPercent: input.driverSplitPercent,
        companySplitPercent: input.companySplitPercent,
        isActive: true,
        mustChangePassword: false,
      },
    });
  }

  return prisma.company.create({
    data: {
      userId: user.id,
      companyName: input.companyName,
      contactPerson: input.contactPerson,
      address: input.address,
      notes: input.notes,
      driverSplitPercent: input.driverSplitPercent,
      companySplitPercent: input.companySplitPercent,
      isActive: true,
      mustChangePassword: false,
    },
  });
}

async function ensureDriver(
  input: {
    driverCode: string;
    name: string;
    phone: string;
    zone: string;
    vehicleTypes: Array<'CAR' | 'PICKUP' | 'VAN' | 'TRAVELLER'>;
    fuelTypes: Array<'ELECTRIC' | 'FUEL'>;
    gearTypes: Array<'MANUAL' | 'AUTOMATIC'>;
    status: DriverStatus;
  },
  passwordHash: string,
) {
  const email = `${input.driverCode.toLowerCase()}@${demoDomain}`;
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      fullName: input.name,
      phone: input.phone,
      passwordHash,
      status: UserStatus.ACTIVE,
    },
    create: {
      email,
      fullName: input.name,
      phone: input.phone,
      passwordHash,
      status: UserStatus.ACTIVE,
    },
  });

  const existing = await prisma.driver.findFirst({
    where: {
      OR: [{ driverCode: input.driverCode }, { userId: user.id }],
    },
  });

  if (existing) {
    return prisma.driver.update({
      where: { id: existing.id },
      data: {
        driverCode: input.driverCode,
        status: input.status,
        zone: input.zone,
        vehicleTypes: input.vehicleTypes,
        fuelTypes: input.fuelTypes,
        gearTypes: input.gearTypes,
      },
      include: { user: true },
    });
  }

  return prisma.driver.create({
    data: {
      userId: user.id,
      driverCode: input.driverCode,
      zone: input.zone,
      vehicleTypes: input.vehicleTypes,
      fuelTypes: input.fuelTypes,
      gearTypes: input.gearTypes,
      status: input.status,
    },
    include: { user: true },
  });
}

type OrderSeedInput = {
  number?: number;
  code?: string;
  status?: OrderStatus;
  companyId?: string | null;
  scheduledAt: Date;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  vehicleNeeded: string;
  contactName: string;
  contactPhone: string;
  notes: string;
  distanceKm: number;
  etaMinutes: number;
  cancellationFee?: number | null;
  cancellationReason?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: string | null;
};

async function ensureOrder(input: OrderSeedInput) {
  const code = input.code ?? orderCode(input.number ?? 1);
  const status = input.status ?? OrderStatus.ACCEPTED;

  const order = await prisma.order.upsert({
    where: { code },
    update: {
      status,
      companyId: input.companyId ?? null,
      notes: input.notes,
    },
    create: {
      code,
      status,
      source: OrderSource.B2B_PORTAL,
      companyId: input.companyId ?? null,
      notes: input.notes,
    },
  });

  await prisma.orderRoute.upsert({
    where: { orderId: order.id },
    update: {
      pickupAddress: input.pickupAddress,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      dropAddress: input.dropAddress,
      dropLatitude: input.dropLatitude,
      dropLongitude: input.dropLongitude,
      scheduledAt: input.scheduledAt,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
    create: {
      orderId: order.id,
      pickupAddress: input.pickupAddress,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      dropAddress: input.dropAddress,
      dropLatitude: input.dropLatitude,
      dropLongitude: input.dropLongitude,
      scheduledAt: input.scheduledAt,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
  });

  await prisma.orderVehicleRequirement.upsert({
    where: { orderId: order.id },
    update: { vehicleNeeded: input.vehicleNeeded },
    create: { orderId: order.id, vehicleNeeded: input.vehicleNeeded },
  });

  await prisma.orderContact.upsert({
    where: { orderId: order.id },
    update: { contactName: input.contactName, contactPhone: input.contactPhone },
    create: {
      orderId: order.id,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
    },
  });

  if (
    input.cancellationFee != null ||
    input.cancellationReason != null ||
    input.cancelledAt != null ||
    input.cancelledBy != null
  ) {
    await prisma.orderCancellation.upsert({
      where: { orderId: order.id },
      update: {
        cancellationFee: input.cancellationFee,
        cancellationReason: input.cancellationReason,
        cancelledAt: input.cancelledAt,
        cancelledBy: input.cancelledBy,
      },
      create: {
        orderId: order.id,
        cancellationFee: input.cancellationFee,
        cancellationReason: input.cancellationReason,
        cancelledAt: input.cancelledAt,
        cancelledBy: input.cancelledBy,
      },
    });
  }

  return {
    ...order,
    scheduledAt: input.scheduledAt,
    pickupAddress: input.pickupAddress,
    dropAddress: input.dropAddress,
    notes: input.notes,
  };
}

type TripSeedCreate = {
  code: string;
  orderId: string | null;
  driverId: string;
  status: TripStatus;
  scheduledAt: Date;
  company: string;
  notes?: string | null;
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel?: string | null;
  vehicleNeeded: string;
  distanceKm: number;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  dropOtp?: string | null;
  startSelfiePath?: string | null;
  closeSelfiePath?: string | null;
  startOdometerReading?: number | null;
  startOdometerPhotoPath?: string | null;
  startClientTimestamp?: Date | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  endedAt?: Date | null;
  outcome?: TripOutcome | null;
  closedBy?: TripClosedBy | null;
  payoutStatus?: TripPayoutStatus | null;
  walletCreditAmount?: number | null;
  payoutCreditedAt?: Date | null;
};

async function ensureTrip(input: TripSeedCreate) {
  const trip = await prisma.trip.upsert({
    where: { code: input.code },
    update: {
      status: input.status,
      orderId: input.orderId,
      driverId: input.driverId,
      scheduledAt: input.scheduledAt,
      company: input.company,
      notes: input.notes,
    },
    create: {
      code: input.code,
      orderId: input.orderId,
      driverId: input.driverId,
      status: input.status,
      scheduledAt: input.scheduledAt,
      company: input.company,
      notes: input.notes,
    },
  });

  await prisma.tripRoute.upsert({
    where: { tripId: trip.id },
    update: {
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      routeShortLabel: input.routeShortLabel,
      vehicleNeeded: input.vehicleNeeded,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
    create: {
      tripId: trip.id,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      routeShortLabel: input.routeShortLabel,
      vehicleNeeded: input.vehicleNeeded,
      distanceKm: input.distanceKm,
      etaMinutes: input.etaMinutes,
    },
  });

  await prisma.tripContact.upsert({
    where: { tripId: trip.id },
    update: {
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactCompanyLabel: input.contactCompanyLabel,
    },
    create: {
      tripId: trip.id,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactCompanyLabel: input.contactCompanyLabel,
    },
  });

  await prisma.tripExecution.upsert({
    where: { tripId: trip.id },
    update: {
      dropOtp: input.dropOtp,
      startSelfiePath: input.startSelfiePath,
      closeSelfiePath: input.closeSelfiePath,
      startOdometerReading: input.startOdometerReading,
      startOdometerPhotoPath: input.startOdometerPhotoPath,
      startClientTimestamp: input.startClientTimestamp,
      startLatitude: input.startLatitude,
      startLongitude: input.startLongitude,
      endLatitude: input.endLatitude,
      endLongitude: input.endLongitude,
      startedAt: input.startedAt,
      completedAt: input.completedAt,
      endedAt: input.endedAt,
    },
    create: {
      tripId: trip.id,
      dropOtp: input.dropOtp,
      startSelfiePath: input.startSelfiePath,
      closeSelfiePath: input.closeSelfiePath,
      startOdometerReading: input.startOdometerReading,
      startOdometerPhotoPath: input.startOdometerPhotoPath,
      startClientTimestamp: input.startClientTimestamp,
      startLatitude: input.startLatitude,
      startLongitude: input.startLongitude,
      endLatitude: input.endLatitude,
      endLongitude: input.endLongitude,
      startedAt: input.startedAt,
      completedAt: input.completedAt,
      endedAt: input.endedAt,
    },
  });

  if (input.outcome != null || input.closedBy != null) {
    await prisma.tripClosure.upsert({
      where: { tripId: trip.id },
      update: { outcome: input.outcome, closedBy: input.closedBy },
      create: {
        tripId: trip.id,
        outcome: input.outcome,
        closedBy: input.closedBy,
      },
    });
  }

  if (
    input.payoutStatus != null ||
    input.walletCreditAmount != null ||
    input.payoutCreditedAt != null
  ) {
    await prisma.tripCommercial.upsert({
      where: { tripId: trip.id },
      update: {
        payoutStatus: input.payoutStatus,
        walletCreditAmount: input.walletCreditAmount,
        payoutCreditedAt: input.payoutCreditedAt,
      },
      create: {
        tripId: trip.id,
        payoutStatus: input.payoutStatus,
        walletCreditAmount: input.walletCreditAmount,
        payoutCreditedAt: input.payoutCreditedAt,
      },
    });
  }

  return trip;
}

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Demo seed requires NODE_ENV=development.');
  }

  const password = process.env.SEED_DRIVER_PASSWORD ?? defaultDriverSeedPassword;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? defaultAdminSeedPassword;
  const companyPassword = process.env.SEED_COMPANY_PASSWORD ?? defaultCompanyPassword;

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const adminPasswordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
  const companyPasswordHash = await argon2.hash(companyPassword, { type: argon2.argon2id });

  const company = await ensureCompanyAccount({
    email: seedCompanyEmail,
    phone: '+919900000090',
    companyName: 'Apex Freight Logistics Ltd',
    contactPerson: 'Venkitesh N S',
    address: 'Plot 42, KINFRA Hi-Tech Park, Kalamassery, Kochi',
    notes: 'Primary B2B Development Seed Partner Account.',
    driverSplitPercent: 80,
    companySplitPercent: 20,
    passwordHash: companyPasswordHash,
  });

  const foreignCompany = await ensureCompanyAccount({
    email: 'foreign.partner@seed.hired.local',
    phone: '+919900000091',
    companyName: 'BlueDart Express Logistics',
    contactPerson: 'Rahul Sharma',
    address: 'Indiranagar, Bengaluru, Karnataka 560038',
    notes: 'Secondary seed company account for multi-tenant isolation testing.',
    driverSplitPercent: 85,
    companySplitPercent: 15,
    passwordHash: companyPasswordHash,
  });

  await Promise.all([
    prisma.companyCreditLimit.upsert({
      where: { companyId: company.id },
      update: {},
      create: { companyId: company.id, creditLimit: 100000, usedCredit: 0, reservedCredit: 0 },
    }),
    prisma.companyCreditLimit.upsert({
      where: { companyId: foreignCompany.id },
      update: {},
      create: { companyId: foreignCompany.id, creditLimit: 100000, usedCredit: 0, reservedCredit: 0 },
    }),
  ]);

  const existingClientChart = await prisma.clientPriceChart.findFirst({
    where: { companyId: null, isDefault: true, isActive: true },
    select: { id: true },
  });
  if (!existingClientChart) {
    await prisma.clientPriceChart.create({
      data: {
        name: 'Default Global Client Price Chart',
        companyId: null,
        isDefault: true,
        isActive: true,
        bands: {
          create: [
            { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 20 },
            { minDistanceKm: 10, maxDistanceKm: 15, baseFare: 400, ratePerKm: 18 },
            { minDistanceKm: 15, maxDistanceKm: null, baseFare: 500, ratePerKm: 15 },
          ],
        },
      },
    });
  }

  const existingDriverChart = await prisma.driverPayoutChart.findFirst({
    where: { isActive: true },
    select: { id: true },
  });
  if (!existingDriverChart) {
    await prisma.driverPayoutChart.create({
      data: {
        name: 'Default Global Driver Payout Chart',
        isActive: true,
        bands: {
          create: [
            { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
            { minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
            { minDistanceKm: 15, maxDistanceKm: null, standardRate: 350, afterEightRate: 450 },
          ],
        },
      },
    });
  }

  await Promise.all([
    ensureAdmin(`admin@${demoDomain}`, AdminRole.SUPER_ADMIN, adminPasswordHash),
    ensureAdmin(`operations.admin@${demoDomain}`, AdminRole.ADMIN, adminPasswordHash),
  ]);

  const demoDrivers = [
    { driverCode: driverCode(1), name: 'Aarav Sharma', phone: '+919900000001', zone: 'Bengaluru Urban', vehicleTypes: ['CAR'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['MANUAL'] as const, status: DriverStatus.ACTIVE },
    { driverCode: driverCode(2), name: 'Vihaan Verma', phone: '+919900000002', zone: 'Bengaluru Urban', vehicleTypes: ['CAR'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['AUTOMATIC'] as const, status: DriverStatus.ACTIVE },
    { driverCode: driverCode(3), name: 'Aditya Nair', phone: '+919900000003', zone: 'Bengaluru Urban', vehicleTypes: ['PICKUP'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['MANUAL'] as const, status: DriverStatus.ACTIVE },
    { driverCode: driverCode(4), name: 'Sai Krishna', phone: '+919900000004', zone: 'Bengaluru Rural', vehicleTypes: ['CAR'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['MANUAL'] as const, status: DriverStatus.ACTIVE },
    { driverCode: driverCode(5), name: 'Mohammed Riyas', phone: '+919900000005', zone: 'Bengaluru Urban', vehicleTypes: ['VAN'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['MANUAL'] as const, status: DriverStatus.PENDING_ONBOARDING },
    { driverCode: driverCode(6), name: 'Rohan Joshi', phone: '+919900000006', zone: 'Bengaluru Urban', vehicleTypes: ['CAR'] as const, fuelTypes: ['FUEL'] as const, gearTypes: ['MANUAL'] as const, status: DriverStatus.SUSPENDED },
  ];

  const seededDrivers = await Promise.all(demoDrivers.map((driver) => ensureDriver({ ...driver, vehicleTypes: [...driver.vehicleTypes], fuelTypes: [...driver.fuelTypes], gearTypes: [...driver.gearTypes] }, passwordHash)));
  const [driver1, driver2, driver3] = seededDrivers;
  const now = new Date();

  const driver1Order = await ensureOrder({
    number: 1,
    companyId: company.id,
    scheduledAt: new Date(now.getTime() - 90 * 60_000),
    pickupAddress: 'Koramangala 5th Block, Bengaluru',
    pickupLatitude: 12.9352,
    pickupLongitude: 77.6245,
    dropAddress: 'Kempegowda International Airport, Bengaluru',
    dropLatitude: 13.1986,
    dropLongitude: 77.7066,
    vehicleNeeded: 'Sedan',
    contactName: 'Demo Contact One',
    contactPhone: '+919900000081',
    notes: 'Ongoing demo trip for expense, live tracking stepper, and cancellation fee testing.',
    distanceKm: 42.5,
    etaMinutes: 85,
  });
  const driver1Trip = await ensureTrip({
    code: tripCode(1),
    orderId: driver1Order.id,
    driverId: driver1.id,
    status: TripStatus.ONGOING,
    scheduledAt: driver1Order.scheduledAt,
    company: demoCompanyName,
    notes: driver1Order.notes,
    pickupLatitude: 12.9352,
    pickupLongitude: 77.6245,
    destinationLatitude: 13.1986,
    destinationLongitude: 77.7066,
    pickupAddress: driver1Order.pickupAddress,
    dropAddress: driver1Order.dropAddress,
    routeShortLabel: 'Koramangala → KIA',
    vehicleNeeded: 'Sedan',
    distanceKm: 42.5,
    etaMinutes: 85,
    contactName: 'Demo Contact One',
    contactPhone: '+919900000081',
    contactCompanyLabel: demoCompanyName,
    dropOtp: '123456',
    startSelfiePath: 'trip-selfies/seed/driver1-trip-001.jpg',
    startOdometerReading: 12500.0,
    startOdometerPhotoPath: 'trip-evidence/seed/driver1-trip-001-start-odo.jpg',
    startClientTimestamp: new Date(now.getTime() - 75 * 60_000),
    startLatitude: 12.9352,
    startLongitude: 77.6245,
    startedAt: new Date(now.getTime() - 75 * 60_000),
  });

  const driver2Order = await ensureOrder({
    number: 2,
    companyId: company.id,
    scheduledAt: new Date(now.getTime() - 30 * 60_000),
    pickupAddress: 'Indiranagar Metro Station, Bengaluru',
    pickupLatitude: 12.9784,
    pickupLongitude: 77.6408,
    dropAddress: 'Electronic City Phase 1, Bengaluru',
    dropLatitude: 12.8399,
    dropLongitude: 77.677,
    vehicleNeeded: 'CAR',
    contactName: 'Demo Contact Two',
    contactPhone: '+919900000082',
    notes: 'Assigned demo trip ready for start-trip and pre-trip-concern testing.',
    distanceKm: 22.8,
    etaMinutes: 55,
  });
  const driver2Trip = await ensureTrip({
    code: tripCode(2),
    orderId: driver2Order.id,
    driverId: driver2.id,
    status: TripStatus.ASSIGNED,
    scheduledAt: driver2Order.scheduledAt,
    company: demoCompanyName,
    notes: driver2Order.notes,
    pickupLatitude: 12.9784,
    pickupLongitude: 77.6408,
    destinationLatitude: 12.8399,
    destinationLongitude: 77.677,
    pickupAddress: driver2Order.pickupAddress,
    dropAddress: driver2Order.dropAddress,
    routeShortLabel: 'Indiranagar → Electronic City',
    vehicleNeeded: 'CAR',
    distanceKm: 22.8,
    etaMinutes: 55,
    contactName: 'Demo Contact Two',
    contactPhone: '+919900000082',
    contactCompanyLabel: demoCompanyName,
    dropOtp: '639427',
  });

  const b2bAssignedOrder = await ensureOrder({
    code: 'B2B-ORDER-ASSIGNED-001',
    companyId: company.id,
    status: OrderStatus.ACCEPTED,
    scheduledAt: new Date(now.getTime() + 10 * 60 * 60_000),
    pickupAddress: 'Koramangala 5th Block, Bengaluru',
    pickupLatitude: 12.9352,
    pickupLongitude: 77.6245,
    dropAddress: 'Electronic City Phase 1, Bengaluru',
    dropLatitude: 12.8399,
    dropLongitude: 77.677,
    vehicleNeeded: 'SUV',
    contactName: 'B2B Assigned Contact',
    contactPhone: '+919900000103',
    notes: 'Accepted and assigned for B2B assignment-response testing.',
    distanceKm: 21.8,
    etaMinutes: 55,
  });
  await ensureOrder({
    code: 'B2B-ORDER-RECEIVED-001',
    companyId: company.id,
    status: OrderStatus.RECEIVED,
    scheduledAt: new Date(now.getTime() + 6 * 60 * 60_000),
    pickupAddress: 'HSR Layout, Bengaluru',
    pickupLatitude: 12.9116,
    pickupLongitude: 77.6389,
    dropAddress: 'Kempegowda International Airport, Bengaluru',
    dropLatitude: 13.1986,
    dropLongitude: 77.7066,
    vehicleNeeded: 'CAR',
    contactName: 'B2B Queue Contact',
    contactPhone: '+919900000101',
    notes: 'Awaiting operations review.',
    distanceKm: 43.2,
    etaMinutes: 80,
  });
  await ensureOrder({
    code: 'B2B-ORDER-ACCEPTED-001',
    companyId: company.id,
    status: OrderStatus.ACCEPTED,
    scheduledAt: new Date(now.getTime() + 8 * 60 * 60_000),
    pickupAddress: 'Manyata Tech Park, Bengaluru',
    pickupLatitude: 13.0475,
    pickupLongitude: 77.6218,
    dropAddress: 'MG Road Metro Station, Bengaluru',
    dropLatitude: 12.9757,
    dropLongitude: 77.6068,
    vehicleNeeded: 'Sedan',
    contactName: 'B2B Accepted Contact',
    contactPhone: '+919900000102',
    notes: 'Accepted; driver assignment is pending.',
    distanceKm: 14.6,
    etaMinutes: 40,
  });
  await ensureTrip({
    code: 'B2B-TRIP-ASSIGNED-001',
    orderId: b2bAssignedOrder.id,
    driverId: driver2.id,
    status: TripStatus.ASSIGNED,
    scheduledAt: b2bAssignedOrder.scheduledAt,
    company: company.companyName,
    notes: 'B2B assignment seed trip.',
    pickupLatitude: 12.9352,
    pickupLongitude: 77.6245,
    destinationLatitude: 12.8399,
    destinationLongitude: 77.677,
    pickupAddress: 'Koramangala 5th Block, Bengaluru',
    dropAddress: 'Electronic City Phase 1, Bengaluru',
    routeShortLabel: 'Koramangala → Electronic City',
    vehicleNeeded: 'SUV',
    distanceKm: 21.8,
    etaMinutes: 55,
    contactName: 'B2B Assigned Contact',
    contactPhone: '+919900000103',
    contactCompanyLabel: company.companyName,
    dropOtp: '246810',
  });

  const completedAt = new Date(now.getTime() - 2 * 24 * 60 * 60_000);
  const driver3Order = await ensureOrder({
    number: 3,
    companyId: company.id,
    scheduledAt: new Date(completedAt.getTime() - 75 * 60_000),
    pickupAddress: 'Whitefield Main Road, Bengaluru',
    pickupLatitude: 12.9698,
    pickupLongitude: 77.7499,
    dropAddress: 'MG Road Metro Station, Bengaluru',
    dropLatitude: 12.9757,
    dropLongitude: 77.6068,
    vehicleNeeded: 'Mini Truck',
    contactName: 'Demo Contact Three',
    contactPhone: '+919900000083',
    notes: 'Completed demo trip for wallet and history testing.',
    distanceKm: 18.6,
    etaMinutes: 50,
  });
  const driver3Trip = await ensureTrip({
    code: tripCode(3),
    orderId: driver3Order.id,
    driverId: driver3.id,
    status: TripStatus.CLOSED,
    scheduledAt: driver3Order.scheduledAt,
    company: demoCompanyName,
    notes: driver3Order.notes,
    pickupLatitude: 12.9698,
    pickupLongitude: 77.7499,
    destinationLatitude: 12.9757,
    destinationLongitude: 77.6068,
    pickupAddress: driver3Order.pickupAddress,
    dropAddress: driver3Order.dropAddress,
    routeShortLabel: 'Whitefield → MG Road',
    vehicleNeeded: 'Mini Truck',
    distanceKm: 18.6,
    etaMinutes: 50,
    contactName: 'Demo Contact Three',
    contactPhone: '+919900000083',
    contactCompanyLabel: demoCompanyName,
    startSelfiePath: 'trip-selfies/seed/driver3-trip-001-start.jpg',
    closeSelfiePath: 'trip-selfies/seed/driver3-trip-001-close.jpg',
    dropOtp: '175864',
    startLatitude: 12.9698,
    startLongitude: 77.7499,
    endLatitude: 12.9757,
    endLongitude: 77.6068,
    startedAt: new Date(completedAt.getTime() - 60 * 60_000),
    completedAt,
    endedAt: completedAt,
    outcome: TripOutcome.COMPLETED,
    closedBy: TripClosedBy.DRIVER,
    payoutStatus: TripPayoutStatus.CREDITED,
    walletCreditAmount: 855,
    payoutCreditedAt: completedAt,
  });

  // Manual one-time trip (no order) — WhatsApp / walk-in business
  await ensureTrip({
    code: tripCode(99),
    orderId: null,
    driverId: driver1.id,
    status: TripStatus.ASSIGNED,
    scheduledAt: new Date(now.getTime() + 2 * 60 * 60_000),
    company: 'Sharma Traders (WhatsApp)',
    notes: 'Manual one-time dispatch seed — no B2B order row.',
    pickupLatitude: 12.97,
    pickupLongitude: 77.59,
    destinationLatitude: 12.98,
    destinationLongitude: 77.61,
    pickupAddress: 'City Market, Bengaluru',
    dropAddress: 'Cubbon Park, Bengaluru',
    routeShortLabel: 'Market → Cubbon',
    vehicleNeeded: 'CAR',
    distanceKm: 4.2,
    etaMinutes: 20,
    contactName: 'Ramesh Sharma',
    contactPhone: '+919900000199',
    contactCompanyLabel: 'Sharma Traders (WhatsApp)',
  });

  const receivedOrder = await ensureOrder({
    code: 'ORD-DEMO-RECEIVED-001',
    status: OrderStatus.RECEIVED,
    companyId: company.id,
    scheduledAt: new Date(now.getTime() + 60 * 60_000),
    pickupAddress: 'Hebbal Flyover, Bengaluru',
    pickupLatitude: 13.0358,
    pickupLongitude: 77.597,
    dropAddress: 'Whitefield ITPL, Bengaluru',
    dropLatitude: 12.9855,
    dropLongitude: 77.7314,
    vehicleNeeded: 'Sedan',
    contactName: 'Rajesh Kumar',
    contactPhone: '+919900000084',
    notes: 'Pre-dispatch booking demo order (status RECEIVED, zero cancellation fee).',
    distanceKm: 25.0,
    etaMinutes: 60,
  });

  const cancelledOrder = await ensureOrder({
    code: 'ORD-DEMO-CANCELLED-001',
    status: OrderStatus.CANCELLED,
    companyId: company.id,
    scheduledAt: new Date(now.getTime() - 3 * 60 * 60_000),
    pickupAddress: 'Jayanagar 4th Block, Bengaluru',
    pickupLatitude: 12.9299,
    pickupLongitude: 77.5824,
    dropAddress: 'Bannerghatta Road, Bengaluru',
    dropLatitude: 12.8943,
    dropLongitude: 77.5986,
    vehicleNeeded: 'Hatchback',
    contactName: 'Sneha Rao',
    contactPhone: '+919900000085',
    notes: 'Cancelled order demo with recorded fee.',
    distanceKm: 12.0,
    etaMinutes: 35,
    cancellationFee: 250,
    cancellationReason: 'Client cancelled after vehicle dispatch.',
    cancelledAt: new Date(now.getTime() - 2 * 60 * 60_000),
    cancelledBy: 'B2B_COMPANY',
  });

  const foreignOrder = await ensureOrder({
    code: 'ORD-FOREIGN-001',
    status: OrderStatus.ACCEPTED,
    companyId: foreignCompany.id,
    scheduledAt: new Date(now.getTime() - 30 * 60_000),
    pickupAddress: 'MG Road Metro Station, Bengaluru',
    pickupLatitude: 12.9757,
    pickupLongitude: 77.6068,
    dropAddress: 'Marathahalli Bridge, Bengaluru',
    dropLatitude: 12.9569,
    dropLongitude: 77.7011,
    vehicleNeeded: 'SUV',
    contactName: 'Foreign Partner Client',
    contactPhone: '+919900000086',
    notes: 'Order belonging to BlueDart Express Logistics for multi-tenant isolation testing.',
    distanceKm: 15.0,
    etaMinutes: 40,
  });

  const existingConcern = await prisma.concern.findFirst({
    where: { tripId: driver3Trip.id, driverId: driver3.id, type: ConcernType.PRE_TRIP },
    select: { id: true },
  });
  if (!existingConcern) {
    await prisma.concern.create({
      data: {
        tripId: driver3Trip.id,
        driverId: driver3.id,
        type: ConcernType.PRE_TRIP,
        reason: ConcernReason.SCHEDULE_CONFLICT,
        description: 'Demo concern that was reviewed and declined.',
        status: ConcernStatus.REJECTED,
        remark: 'Trip remained assigned after review.',
      },
    });
  }

  const existingExpense = await prisma.tripExpense.findFirst({
    where: { tripId: driver3Trip.id, driverId: driver3.id, type: TripExpenseType.FUEL },
    select: { id: true },
  });
  if (!existingExpense) {
    await prisma.tripExpense.create({
      data: {
        tripId: driver3Trip.id,
        driverId: driver3.id,
        type: TripExpenseType.FUEL,
        amount: 500,
        description: 'Demo fuel expense.',
      },
    });
  }

  const driver4 = await prisma.driver.findUniqueOrThrow({ where: { driverCode: driverCode(4) } });
  const driver5 = await prisma.driver.findUniqueOrThrow({ where: { driverCode: driverCode(5) } });
  const unavailableDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  await prisma.leaveRequest.upsert({
    where: { driverId_forDate: { driverId: driver4.id, forDate: unavailableDate } },
    update: { responseStatus: 'NO', requestStatus: 'APPROVED', promptSentAt: now },
    create: {
      driverId: driver4.id,
      forDate: unavailableDate,
      responseStatus: 'NO',
      requestStatus: 'APPROVED',
      promptSentAt: now,
    },
  });

  const pendingDocuments: Array<{ type: DriverDocumentType; side: DriverDocumentSide }> = [
    { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
    { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
  ];
  await Promise.all(
    pendingDocuments.map(({ type, side }) =>
      prisma.driverDocument.upsert({
        where: { driverId_documentType_side: { driverId: driver5.id, documentType: type, side } },
        update: {},
        create: {
          driverId: driver5.id,
          documentType: type,
          side,
          objectKey: `seed/documents/${driverCode(5)}/${type}-${side}`,
          status: DriverDocumentStatus.PENDING_UPLOAD,
        },
      }),
    ),
  );

  console.log('========================================================================');
  console.log('Shared Development Seed Successfully Applied');
  console.log('========================================================================');
  console.table([
    { entity: 'Primary Company', id: company.id, login: seedCompanyEmail },
    { entity: 'Foreign Company', id: foreignCompany.id, login: 'foreign.partner@seed.hired.local' },
    { entity: 'Super Admin', id: `admin@${demoDomain}`, login: `admin@${demoDomain}` },
    { entity: 'Driver 1', id: driver1.id, login: driver1.user.email },
    { entity: 'Driver 2', id: driver2.id, login: driver2.user.email },
    { entity: 'Driver 3', id: driver3.id, login: driver3.user.email },
  ]);
  console.log('\n--- Seeded Development Login Credentials ---');
  console.table([
    { account: 'Primary Company', login: seedCompanyEmail, password: companyPassword },
    { account: 'Foreign Company', login: 'foreign.partner@seed.hired.local', password: companyPassword },
    { account: 'Super Admin', login: `admin@${demoDomain}`, password: adminPassword },
    { account: 'Operations Admin', login: `operations.admin@${demoDomain}`, password: adminPassword },
    { account: 'Driver 1', login: driver1.user.email, password },
    { account: 'Driver 2', login: driver2.user.email, password },
    { account: 'Driver 3', login: driver3.user.email, password },
    { account: 'Driver 4', login: `${driverCode(4).toLowerCase()}@${demoDomain}`, password },
    { account: 'Driver 5', login: `${driverCode(5).toLowerCase()}@${demoDomain}`, password },
    { account: 'Driver 6', login: `${driverCode(6).toLowerCase()}@${demoDomain}`, password },
  ]);
  console.log('These credentials are for the local development database only.');

  console.log('\n--- B2B Seed Orders for Manual Testing ---');
  console.table([
    { code: driver1Order.code, id: driver1Order.id, status: driver1Order.status, trip: 'ONGOING', otp: '123456' },
    { code: driver2Order.code, id: driver2Order.id, status: driver2Order.status, trip: 'ASSIGNED', otp: '639427' },
    { code: driver3Order.code, id: driver3Order.id, status: driver3Order.status, trip: 'CLOSED', otp: 'N/A' },
    { code: receivedOrder.code, id: receivedOrder.id, status: receivedOrder.status, trip: 'NONE', otp: 'N/A' },
    { code: cancelledOrder.code, id: cancelledOrder.id, status: cancelledOrder.status, trip: 'NONE', otp: 'N/A' },
    { code: foreignOrder.code, id: foreignOrder.id, status: foreignOrder.status, trip: 'NONE', otp: 'N/A' },
    { code: tripCode(99), id: '(manual)', status: 'ASSIGNED', trip: 'NO ORDER', otp: 'N/A' },
  ]);
  console.log(`Driver 1 Trip ID: ${driver1Trip.id}`);
  console.log(`Driver 2 Trip ID: ${driver2Trip.id}`);
  console.log(`Driver 3 Trip ID: ${driver3Trip.id}`);
  console.log('========================================================================\n');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
