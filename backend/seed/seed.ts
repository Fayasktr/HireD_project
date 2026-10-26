// ==============================================================================
// Shared Development Database Seeder
// Seeds idempotent realistic data for local development & manual endpoint verification
// ==============================================================================

import {
  PrismaClient,
  Role,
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

async function ensureDriver(
  input: {
    driverCode: string; name: string; phone: string; district: string;
    vehicleTypes: Array<'CAR' | 'PICKUP' | 'VAN' | 'TRAVELLER'>;
    fuelTypes: Array<'ELECTRIC' | 'FUEL'>;
    gearTypes: Array<'MANUAL' | 'AUTOMATIC'>;
    status: DriverStatus;
  },
  passwordHash: string
) {
  // find existing driver by code or phone
  const existing = await prisma.driver.findFirst({
    where: {
      OR: [
        { driverCode: input.driverCode },
        { phone: input.phone },
      ],
    },
  });

  if (existing) {
    return prisma.driver.update({
      where: { id: existing.id },
      data: {
        driverCode: input.driverCode,
        fullName: input.name,
        status: input.status,
        passwordHash,
      },
    });
  }

  return prisma.driver.create({
    data: {
      driverCode: input.driverCode,
      fullName: input.name,
      email: `${input.driverCode.toLowerCase()}@${demoDomain}`,
      phone: input.phone,
      passwordHash,
      district: input.district,
      vehicleTypes: input.vehicleTypes,
      fuelTypes: input.fuelTypes,
      gearTypes: input.gearTypes,
      status: input.status,
    },
  });
}

async function ensureOrder(input: {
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
}) {
  const code = input.code ?? orderCode(input.number ?? 1);
  const status = input.status ?? OrderStatus.ACCEPTED;
  const { number, ...order } = input;
  const savedOrder = await prisma.order.upsert({
    where: { code },
    update: {
      status,
      companyId: input.companyId,
      cancellationFee: input.cancellationFee,
      cancellationReason: input.cancellationReason,
      cancelledAt: input.cancelledAt,
      cancelledBy: input.cancelledBy,
    },
    create: {
      code,
      status,
      source: OrderSource.B2B_PORTAL,
      ...order,
    },
  });

  // Seed inputs always include these fields, even though persisted orders may be nullable.
  return { ...savedOrder, ...order };
}

async function ensureCompanyTripOrder(input: {
  code: string; companyId: string; status: OrderStatus; scheduledAt: Date;
  pickupAddress: string; pickupLatitude: number; pickupLongitude: number;
  dropAddress: string; dropLatitude: number; dropLongitude: number;
  vehicleNeeded: string; contactName: string; contactPhone: string; notes: string;
  distanceKm: number; etaMinutes: number;
}) {
  const { code, ...order } = input;
  return prisma.order.upsert({
    where: { code },
    update: { companyId: order.companyId },
    create: { code, source: OrderSource.B2B_PORTAL, ...order },
  });
}

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Demo seed requires NODE_ENV=development.');
  }
  // Development-only fallback credentials. Set variables before the first run to override them.
  const password = process.env.SEED_DRIVER_PASSWORD ?? defaultDriverSeedPassword;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? defaultAdminSeedPassword;
  const companyPassword = process.env.SEED_COMPANY_PASSWORD ?? defaultCompanyPassword;

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const adminPasswordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
  const companyPasswordHash = await argon2.hash(companyPassword, { type: argon2.argon2id });

  // 1. Primary B2B Partner Company
  const company = await prisma.company.upsert({
    where: { contactEmail: seedCompanyEmail },
    update: {
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      companyName: 'Apex Freight Logistics Ltd',
      contactPerson: 'Venkitesh N S',
      contactEmail: seedCompanyEmail,
      contactPhone: '+919900000090',
      address: 'Plot 42, KINFRA Hi-Tech Park, Kalamassery, Kochi',
      notes: 'Primary B2B Development Seed Partner Account.',
      passwordHash: companyPasswordHash,
      driverSplitPercent: 80,
      companySplitPercent: 20,
      isActive: true,
      mustChangePassword: false,
    },
  });

  // 2. Secondary Foreign Partner Company (for multi-tenant isolation testing)
  const foreignCompany = await prisma.company.upsert({
    where: { contactEmail: 'foreign.partner@seed.hired.local' },
    update: {
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      companyName: 'BlueDart Express Logistics',
      contactPerson: 'Rahul Sharma',
      contactEmail: 'foreign.partner@seed.hired.local',
      contactPhone: '+919900000091',
      address: 'Indiranagar, Bengaluru, Karnataka 560038',
      notes: 'Secondary seed company account for multi-tenant isolation testing.',
      passwordHash: companyPasswordHash,
      driverSplitPercent: 85,
      companySplitPercent: 15,
      isActive: true,
      mustChangePassword: false,
    },
  });

  await Promise.all([
    { email: `admin@${demoDomain}`, role: Role.SUPER_ADMIN },
    { email: `operations.admin@${demoDomain}`, role: Role.ADMIN },
  ].map(({ email, role }) => prisma.user.upsert({
    where: { email }, update: {},
    create: { email, passwordHash: adminPasswordHash, role, status: UserStatus.ACTIVE },
  })));

  const demoDrivers = [
    { driverCode: driverCode(1), name: 'Aarav Sharma', phone: '+919900000001', district: 'Bengaluru Urban', vehicleTypes: ['CAR'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'], status: DriverStatus.ACTIVE },
    { driverCode: driverCode(2), name: 'Vihaan Verma', phone: '+919900000002', district: 'Bengaluru Urban', vehicleTypes: ['CAR'], fuelTypes: ['FUEL'], gearTypes: ['AUTOMATIC'], status: DriverStatus.ACTIVE },
    { driverCode: driverCode(3), name: 'Aditya Nair', phone: '+919900000003', district: 'Bengaluru Urban', vehicleTypes: ['PICKUP'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'], status: DriverStatus.ACTIVE },
    { driverCode: driverCode(4), name: 'Sai Krishna', phone: '+919900000004', district: 'Bengaluru Rural', vehicleTypes: ['CAR'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'], status: DriverStatus.ACTIVE },
    { driverCode: driverCode(5), name: 'Mohammed Riyas', phone: '+919900000005', district: 'Bengaluru Urban', vehicleTypes: ['VAN'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'], status: DriverStatus.PENDING_ONBOARDING },
    { driverCode: driverCode(6), name: 'Rohan Joshi', phone: '+919900000006', district: 'Bengaluru Urban', vehicleTypes: ['CAR'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'], status: DriverStatus.SUSPENDED },
  ];

  const [driver1, driver2, driver3] = await Promise.all(demoDrivers.map((driver) => ensureDriver(driver, passwordHash)));
  const now = new Date();

  // Driver 1: active ongoing trip — expense, OTP, close-trip, and emergency-concern testing.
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
  const driver1Trip = await prisma.trip.upsert({
    where: { code: tripCode(1) }, update: {},
    create: {
      code: tripCode(1), orderId: driver1Order.id, driverId: driver1.id, status: TripStatus.ONGOING,
      scheduledAt: driver1Order.scheduledAt, pickupLatitude: 12.9352, pickupLongitude: 77.6245,
      destinationLatitude: 13.1986, destinationLongitude: 77.7066,
      pickupAddress: driver1Order.pickupAddress, dropAddress: driver1Order.dropAddress,
      routeShortLabel: 'Koramangala → KIA', company: demoCompanyName, vehicleNeeded: 'Sedan',
      distanceKm: 42.5, etaMinutes: 85, contactName: 'Demo Contact One', contactPhone: '+919900000081',
      contactCompanyLabel: demoCompanyName, notes: driver1Order.notes, dropOtp: '123456',
      startSelfiePath: 'trip-selfies/seed/driver1-trip-001.jpg',
      startClientTimestamp: new Date(now.getTime() - 75 * 60_000), startLatitude: 12.9352,
      startLongitude: 77.6245, startedAt: new Date(now.getTime() - 75 * 60_000),
    },
  });

  // Driver 2: active assigned trip — start-trip and pre-trip-concern testing.
  const driver2Order = await ensureOrder({
    number: 2, companyId: company.id, scheduledAt: new Date(now.getTime() - 30 * 60_000),
    pickupAddress: 'Indiranagar Metro Station, Bengaluru', pickupLatitude: 12.9784, pickupLongitude: 77.6408,
    dropAddress: 'Electronic City Phase 1, Bengaluru', dropLatitude: 12.8399, dropLongitude: 77.677,
    vehicleNeeded: 'CAR', contactName: 'Demo Contact Two', contactPhone: '+919900000082',
    notes: 'Assigned demo trip ready for start-trip and pre-trip-concern testing.', distanceKm: 22.8, etaMinutes: 55,
  });
  const driver2Trip = await prisma.trip.upsert({
    where: { code: tripCode(2) }, update: {},
    create: {
      code: tripCode(2), orderId: driver2Order.id, driverId: driver2.id, status: TripStatus.ASSIGNED,
      scheduledAt: driver2Order.scheduledAt, pickupLatitude: 12.9784, pickupLongitude: 77.6408,
      destinationLatitude: 12.8399, destinationLongitude: 77.677,
      pickupAddress: driver2Order.pickupAddress, dropAddress: driver2Order.dropAddress,
      routeShortLabel: 'Indiranagar → Electronic City', company: demoCompanyName, vehicleNeeded: 'CAR',
      distanceKm: 22.8, etaMinutes: 55, contactName: 'Demo Contact Two', contactPhone: '+919900000082',
      contactCompanyLabel: demoCompanyName, notes: driver2Order.notes, dropOtp: '639427',
    },
  });

  // B2B lifecycle coverage: received, accepted-awaiting-assignment, and accepted-assigned.
  const b2bReceivedOrder = await ensureCompanyTripOrder({
    code: 'B2B-ORDER-RECEIVED-001', companyId: company.id, status: OrderStatus.RECEIVED,
    scheduledAt: new Date(now.getTime() + 6 * 60 * 60_000),
    pickupAddress: 'HSR Layout, Bengaluru', pickupLatitude: 12.9116, pickupLongitude: 77.6389,
    dropAddress: 'Kempegowda International Airport, Bengaluru', dropLatitude: 13.1986, dropLongitude: 77.7066,
    vehicleNeeded: 'CAR', contactName: 'B2B Queue Contact', contactPhone: '+919900000101',
    notes: 'Awaiting operations review.', distanceKm: 43.2, etaMinutes: 80,
  });
  const b2bAcceptedOrder = await ensureCompanyTripOrder({
    code: 'B2B-ORDER-ACCEPTED-001', companyId: company.id, status: OrderStatus.ACCEPTED,
    scheduledAt: new Date(now.getTime() + 8 * 60 * 60_000),
    pickupAddress: 'Manyata Tech Park, Bengaluru', pickupLatitude: 13.0475, pickupLongitude: 77.6218,
    dropAddress: 'MG Road Metro Station, Bengaluru', dropLatitude: 12.9757, dropLongitude: 77.6068,
    vehicleNeeded: 'Sedan', contactName: 'B2B Accepted Contact', contactPhone: '+919900000102',
    notes: 'Accepted; driver assignment is pending.', distanceKm: 14.6, etaMinutes: 40,
  });
  const b2bAssignedOrder = await ensureCompanyTripOrder({
    code: 'B2B-ORDER-ASSIGNED-001', companyId: company.id, status: OrderStatus.ACCEPTED,
    scheduledAt: new Date(now.getTime() + 10 * 60 * 60_000),
    pickupAddress: 'Koramangala 5th Block, Bengaluru', pickupLatitude: 12.9352, pickupLongitude: 77.6245,
    dropAddress: 'Electronic City Phase 1, Bengaluru', dropLatitude: 12.8399, dropLongitude: 77.677,
    vehicleNeeded: 'SUV', contactName: 'B2B Assigned Contact', contactPhone: '+919900000103',
    notes: 'Accepted and assigned for B2B assignment-response testing.', distanceKm: 21.8, etaMinutes: 55,
  });
  await prisma.trip.upsert({
    where: { code: 'B2B-TRIP-ASSIGNED-001' }, update: {},
    create: {
      code: 'B2B-TRIP-ASSIGNED-001', orderId: b2bAssignedOrder.id, driverId: driver2.id,
      status: TripStatus.ASSIGNED, scheduledAt: b2bAssignedOrder.scheduledAt ?? new Date(now.getTime() + 10 * 60 * 60_000),
      pickupLatitude: 12.9352, pickupLongitude: 77.6245, destinationLatitude: 12.8399, destinationLongitude: 77.677,
      pickupAddress: 'Koramangala 5th Block, Bengaluru', dropAddress: 'Electronic City Phase 1, Bengaluru',
      routeShortLabel: 'Koramangala → Electronic City', company: company.companyName, vehicleNeeded: 'SUV',
      distanceKm: 21.8, etaMinutes: 55, contactName: 'B2B Assigned Contact', contactPhone: '+919900000103',
      contactCompanyLabel: company.companyName, notes: 'B2B assignment seed trip.', dropOtp: '246810',
    },
  });

  // Driver 3: completed trip — history, wallet, expense, and resolved-concern testing.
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
  const driver3Trip = await prisma.trip.upsert({
    where: { code: tripCode(3) }, update: {},
    create: {
      code: tripCode(3), orderId: driver3Order.id, driverId: driver3.id, status: TripStatus.CLOSED,
      scheduledAt: driver3Order.scheduledAt, pickupLatitude: 12.9698, pickupLongitude: 77.7499,
      destinationLatitude: 12.9757, destinationLongitude: 77.6068,
      pickupAddress: driver3Order.pickupAddress, dropAddress: driver3Order.dropAddress,
      routeShortLabel: 'Whitefield → MG Road', company: demoCompanyName, vehicleNeeded: 'Mini Truck',
      distanceKm: 18.6, etaMinutes: 50, contactName: 'Demo Contact Three', contactPhone: '+919900000083',
      contactCompanyLabel: demoCompanyName, notes: driver3Order.notes,
      startSelfiePath: 'trip-selfies/seed/driver3-trip-001-start.jpg',
      closeSelfiePath: 'trip-selfies/seed/driver3-trip-001-close.jpg', dropOtp: '175864',
      startLatitude: 12.9698, startLongitude: 77.7499, endLatitude: 12.9757, endLongitude: 77.6068,
      startedAt: new Date(completedAt.getTime() - 60 * 60_000), completedAt, endedAt: completedAt,
      outcome: TripOutcome.COMPLETED, closedBy: TripClosedBy.DRIVER,
      payoutStatus: TripPayoutStatus.CREDITED, walletCreditAmount: 855, payoutCreditedAt: completedAt,
    },
  });

  // Demo Order 4: Freshly received booking (pre-dispatch, unassigned, free cancellation)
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

  // Demo Order 5: Cancelled booking with recorded fee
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

  // Demo Order 6: Foreign company order for multi-tenant isolation verification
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
    where: { tripId: driver3Trip.id, driverId: driver3.id, type: ConcernType.PRE_TRIP }, select: { id: true },
  });
  if (!existingConcern) {
    await prisma.concern.create({
      data: {
        tripId: driver3Trip.id, driverId: driver3.id, type: ConcernType.PRE_TRIP,
        reason: ConcernReason.SCHEDULE_CONFLICT, description: 'Demo concern that was reviewed and declined.',
        status: ConcernStatus.REJECTED, remark: 'Trip remained assigned after review.',
      },
    });
  }
  const existingExpense = await prisma.tripExpense.findFirst({
    where: { tripId: driver3Trip.id, driverId: driver3.id, type: TripExpenseType.FUEL }, select: { id: true },
  });
  if (!existingExpense) {
    await prisma.tripExpense.create({
      data: { tripId: driver3Trip.id, driverId: driver3.id, type: TripExpenseType.FUEL, amount: 500, description: 'Demo fuel expense.' },
    });
  }

  const driver4 = await prisma.driver.findUniqueOrThrow({ where: { driverCode: driverCode(4) } });
  const driver5 = await prisma.driver.findUniqueOrThrow({ where: { driverCode: driverCode(5) } });
  const unavailableDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  await prisma.driverAvailability.upsert({
    where: { driverId_unavailableDate: { driverId: driver4.id, unavailableDate } },
    update: {}, create: { driverId: driver4.id, unavailableDate },
  });

  const pendingDocuments: Array<{ type: DriverDocumentType; side: DriverDocumentSide }> = [
    { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
    { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
    { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
    { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
  ];
  await Promise.all(pendingDocuments.map(({ type, side }) => prisma.driverDocument.upsert({
    where: { driverId_documentType_side: { driverId: driver5.id, documentType: type, side } },
    update: {},
    create: {
      driverId: driver5.id, documentType: type, side,
      objectKey: `seed/documents/${driverCode(5)}/${type}-${side}`,
      status: DriverDocumentStatus.PENDING_UPLOAD,
    },
  })));

  console.log('========================================================================');
  console.log('Shared Development Seed Successfully Applied');
  console.log('========================================================================');
  console.table([
    { entity: 'Primary Company', id: company.id, login: seedCompanyEmail },
    { entity: 'Foreign Company', id: foreignCompany.id, login: 'foreign.partner@seed.hired.local' },
    { entity: 'Super Admin', id: 'admin@seed.hired.local', login: 'admin@seed.hired.local' },
    { entity: 'Driver 1', id: driver1.id, login: driver1.email },
    { entity: 'Driver 2', id: driver2.id, login: driver2.email },
    { entity: 'Driver 3', id: driver3.id, login: driver3.email },
  ]);
  console.log('\n--- Seeded Development Login Credentials ---');
  console.table([
    { account: 'Primary Company', login: seedCompanyEmail, password: companyPassword },
    { account: 'Foreign Company', login: 'foreign.partner@seed.hired.local', password: companyPassword },
    { account: 'Super Admin', login: 'admin@seed.hired.local', password: adminPassword },
    { account: 'Operations Admin', login: 'operations.admin@seed.hired.local', password: adminPassword },
    { account: 'Driver 1', login: driver1.email, password },
    { account: 'Driver 2', login: driver2.email, password },
    { account: 'Driver 3', login: driver3.email, password },
    { account: 'Driver 4', login: `${driverCode(4).toLowerCase()}@${demoDomain}`, password },
    { account: 'Driver 5', login: `${driverCode(5).toLowerCase()}@${demoDomain}`, password },
    { account: 'Driver 6', login: `${driverCode(6).toLowerCase()}@${demoDomain}`, password },
  ]);
  console.log('These credentials are for the local development database only.');

  console.log('\n--- B2B Seed Orders for Manual Testing ---');
  console.table([
    { code: driver1Order.code, id: driver1Order.id, status: driver1Order.status, trip: 'ONGOING', otp: '123456', cancelFee: '₹250' },
    { code: driver2Order.code, id: driver2Order.id, status: driver2Order.status, trip: 'ASSIGNED', otp: '639427', cancelFee: '₹0' },
    { code: driver3Order.code, id: driver3Order.id, status: driver3Order.status, trip: 'CLOSED', otp: 'N/A', cancelFee: 'N/A' },
    { code: receivedOrder.code, id: receivedOrder.id, status: receivedOrder.status, trip: 'NONE', otp: 'N/A', cancelFee: '₹0' },
    { code: cancelledOrder.code, id: cancelledOrder.id, status: cancelledOrder.status, trip: 'NONE', otp: 'N/A', cancelFee: '₹250 (CANCELLED)' },
    { code: foreignOrder.code, id: foreignOrder.id, status: foreignOrder.status, trip: 'NONE', otp: 'N/A', cancelFee: 'Foreign tenant (IDOR test)' },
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
