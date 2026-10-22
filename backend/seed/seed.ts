import argon2 from 'argon2';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import {
  ConcernReason, ConcernStatus, ConcernType, DriverDocumentSide, DriverDocumentStatus,
  DriverDocumentType, OrderSource, OrderStatus, PrismaClient, Role, UserStatus,
  TripClosedBy, TripExpenseType, TripOutcome, TripPayoutStatus, TripStatus,
} from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const demoDomain = 'seed.hired.local';
const demoCompanyName = 'Seed Active Logistics';
const seedCompanyEmail = 'venkiteshns2001@gmail.com';
const dummySeedPassword = 'DummySeed@2026';
const dummyCompanyPassword = 'DummyCompany@2026';
const driverCode = (number: number) => `DRV-DRIVER${number}-001`;
const driverEmail = (number: number) => `driver${number}@${demoDomain}`;
const driverPhone = (number: number) => `+9199000000${String(number).padStart(2, '0')}`;
const tripCode = (number: number) => `DRIVER${number}-TRIP-001`;
const orderCode = (number: number) => `DRIVER${number}-ORDER-001`;

type DemoDriver = {
  number: number;
  status: 'ACTIVE' | 'PENDING_ONBOARDING' | 'SUSPENDED';
  vehicleType: string;
  vehicleNumber: string;
  vehicleModel: string;
};

const demoDrivers: DemoDriver[] = [
  { number: 1, status: 'ACTIVE', vehicleType: 'Sedan', vehicleNumber: 'KA01AB1234', vehicleModel: 'Toyota Etios' },
  { number: 2, status: 'ACTIVE', vehicleType: 'SUV', vehicleNumber: 'KA02CD2345', vehicleModel: 'Mahindra XUV500' },
  { number: 3, status: 'ACTIVE', vehicleType: 'Mini Truck', vehicleNumber: 'KA03EF3456', vehicleModel: 'Tata Ace Gold' },
  { number: 4, status: 'ACTIVE', vehicleType: 'Hatchback', vehicleNumber: 'KA04GH4567', vehicleModel: 'Maruti Swift' },
  { number: 5, status: 'PENDING_ONBOARDING', vehicleType: 'Van', vehicleNumber: 'KA05IJ5678', vehicleModel: 'Force Traveller' },
  { number: 6, status: 'SUSPENDED', vehicleType: 'Sedan', vehicleNumber: 'KA06KL6789', vehicleModel: 'Honda Amaze' },
];

async function ensureDriver(input: DemoDriver, passwordHash: string) {
  return prisma.driver.upsert({
    where: { driverCode: driverCode(input.number) },
    // Do not overwrite data changed through the shared development URL.
    update: {},
    create: {
      driverCode: driverCode(input.number), fullName: `Demo Driver ${input.number}`,
      email: driverEmail(input.number), phone: driverPhone(input.number), passwordHash,
      district: 'Bengaluru Urban', pincode: '560001', locality: 'Koramangala',
      vehicleType: input.vehicleType, vehicleNumber: input.vehicleNumber,
      vehicleModel: input.vehicleModel, status: input.status,
    },
  });
}

async function ensureOrder(input: {
  number: number; companyId: string; scheduledAt: Date; pickupAddress: string; pickupLatitude: number;
  pickupLongitude: number; dropAddress: string; dropLatitude: number; dropLongitude: number;
  vehicleNeeded: string; contactName: string; contactPhone: string; notes: string;
  distanceKm: number; etaMinutes: number;
}) {
  const { number, ...order } = input;
  const savedOrder = await prisma.order.upsert({
    where: { code: orderCode(number) },
    update: { companyId: order.companyId },
    create: { code: orderCode(number), status: OrderStatus.ACCEPTED, source: OrderSource.B2B_PORTAL, ...order },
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
  // Development-only fallback credentials. Set the environment variables to override them.
  const password = process.env.SEED_DRIVER_PASSWORD ?? dummySeedPassword;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? dummySeedPassword;

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const companyPasswordHash = await argon2.hash(dummyCompanyPassword, { type: argon2.argon2id });

  const company = await prisma.company.upsert({
    where: { contactEmail: seedCompanyEmail },
    // Do not overwrite data changed through the shared development URL.
    update: {},
    create: {
      companyName: 'Venkitesh Logistics',
      contactPerson: 'Venkitesh N S',
      contactEmail: seedCompanyEmail,
      contactPhone: '+919900000090',
      address: 'Koramangala, Bengaluru, Karnataka 560034',
      notes: 'Development seed company account.',
      passwordHash: companyPasswordHash,
      driverSplitPercent: 80,
      companySplitPercent: 20,
      isActive: true,
      mustChangePassword: false,
    },
  });

  await Promise.all([
    { email: `admin@${demoDomain}`, role: Role.SUPER_ADMIN },
    { email: `operations.admin@${demoDomain}`, role: Role.DISPATCHER },
  ].map(({ email, role }) => prisma.user.upsert({
    where: { email }, update: {},
    create: { email, passwordHash: adminPasswordHash, role, status: UserStatus.ACTIVE },
  })));

  const [driver1, driver2, driver3] = await Promise.all(demoDrivers.map((driver) => ensureDriver(driver, passwordHash)));
  const now = new Date();

  // Driver 1: active ongoing trip — expense, OTP, close-trip, and emergency-concern testing.
  const driver1Order = await ensureOrder({
    number: 1, companyId: company.id, scheduledAt: new Date(now.getTime() - 90 * 60_000),
    pickupAddress: 'Koramangala 5th Block, Bengaluru', pickupLatitude: 12.9352, pickupLongitude: 77.6245,
    dropAddress: 'Kempegowda International Airport, Bengaluru', dropLatitude: 13.1986, dropLongitude: 77.7066,
    vehicleNeeded: 'Sedan', contactName: 'Demo Contact One', contactPhone: '+919900000081',
    notes: 'Ongoing demo trip for expense and close-trip testing.', distanceKm: 42.5, etaMinutes: 85,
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
    vehicleNeeded: 'SUV', contactName: 'Demo Contact Two', contactPhone: '+919900000082',
    notes: 'Assigned demo trip ready for start-trip and pre-trip-concern testing.', distanceKm: 22.8, etaMinutes: 55,
  });
  const driver2Trip = await prisma.trip.upsert({
    where: { code: tripCode(2) }, update: {},
    create: {
      code: tripCode(2), orderId: driver2Order.id, driverId: driver2.id, status: TripStatus.ASSIGNED,
      scheduledAt: driver2Order.scheduledAt, pickupLatitude: 12.9784, pickupLongitude: 77.6408,
      destinationLatitude: 12.8399, destinationLongitude: 77.677,
      pickupAddress: driver2Order.pickupAddress, dropAddress: driver2Order.dropAddress,
      routeShortLabel: 'Indiranagar → Electronic City', company: demoCompanyName, vehicleNeeded: 'SUV',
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
    vehicleNeeded: 'SUV', contactName: 'B2B Queue Contact', contactPhone: '+919900000101',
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
    vehicleNeeded: driver2.vehicleType ?? 'SUV', contactName: 'B2B Assigned Contact', contactPhone: '+919900000103',
    notes: 'Accepted and assigned for B2B assignment-response testing.', distanceKm: 21.8, etaMinutes: 55,
  });
  await prisma.trip.upsert({
    where: { code: 'B2B-TRIP-ASSIGNED-001' }, update: {},
    create: {
      code: 'B2B-TRIP-ASSIGNED-001', orderId: b2bAssignedOrder.id, driverId: driver2.id,
      status: TripStatus.ASSIGNED, scheduledAt: b2bAssignedOrder.scheduledAt ?? new Date(now.getTime() + 10 * 60 * 60_000),
      pickupLatitude: 12.9352, pickupLongitude: 77.6245, destinationLatitude: 12.8399, destinationLongitude: 77.677,
      pickupAddress: 'Koramangala 5th Block, Bengaluru', dropAddress: 'Electronic City Phase 1, Bengaluru',
      routeShortLabel: 'Koramangala → Electronic City', company: company.companyName, vehicleNeeded: driver2.vehicleType ?? 'SUV',
      distanceKm: 21.8, etaMinutes: 55, contactName: 'B2B Assigned Contact', contactPhone: '+919900000103',
      contactCompanyLabel: company.companyName, notes: 'B2B assignment seed trip.', dropOtp: '246810',
    },
  });

  // Driver 3: completed trip — history, wallet, expense, and resolved-concern testing.
  const completedAt = new Date(now.getTime() - 2 * 24 * 60 * 60_000);
  const driver3Order = await ensureOrder({
    number: 3, companyId: company.id, scheduledAt: new Date(completedAt.getTime() - 75 * 60_000),
    pickupAddress: 'Whitefield Main Road, Bengaluru', pickupLatitude: 12.9698, pickupLongitude: 77.7499,
    dropAddress: 'MG Road Metro Station, Bengaluru', dropLatitude: 12.9757, dropLongitude: 77.6068,
    vehicleNeeded: 'Mini Truck', contactName: 'Demo Contact Three', contactPhone: '+919900000083',
    notes: 'Completed demo trip for wallet and history testing.', distanceKm: 18.6, etaMinutes: 50,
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
    { type: DriverDocumentType.PASSBOOK, side: DriverDocumentSide.SINGLE },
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

  console.log('Shared development seed is ready.');
  console.table([
    { driver: 'Driver 1', scenario: 'Active: ongoing trip, OTP 123456' },
    { driver: 'Driver 2', scenario: 'Active: assigned trip' },
    { driver: 'Driver 3', scenario: 'Active: completed trip, history, wallet, expense' },
    { driver: 'Driver 4', scenario: 'Active: no trips (empty state)' },
    { driver: 'Driver 5', scenario: 'Pending onboarding' },
    { driver: 'Driver 6', scenario: 'Suspended login' },
    { driver: 'Admin users', scenario: 'Super admin and normal admin (DISPATCHER role)' },
    { driver: 'Company', scenario: `Active company account: ${seedCompanyEmail}` },
    { driver: 'B2B lifecycle', scenario: `${b2bReceivedOrder.code} received; ${b2bAcceptedOrder.code} accepted; ${b2bAssignedOrder.code} assigned` },
  ]);
  console.log(`All demo-driver emails use @${demoDomain}.`);
  console.log(`Company seed password (dummy): ${dummyCompanyPassword}`);
  console.log(`Driver 1 trip ID: ${driver1Trip.id}; Driver 2 trip ID: ${driver2Trip.id}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
