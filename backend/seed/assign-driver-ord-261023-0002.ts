import argon2 from 'argon2';
import dotenv from 'dotenv';
import { DriverStatus, OrderSource, OrderStatus, PrismaClient, TripStatus } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const orderCode = 'ORD-261023-0002';
const tripCode = 'B2B-TRIP-261023-0002';
const seedDriverCode = 'DRV-SEED-261023-0002';

function startOfUtcDay(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

function normalized(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase() ?? '';
}

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('This assignment seed requires NODE_ENV=development.');
  }

  let order = await prisma.order.findUnique({
    where: { code: orderCode },
    include: {
      trip: { include: { driver: { select: { driverCode: true, fullName: true } } } },
      vehicle: { select: { vehicleType: true } },
    },
  });

  let createdOrder = false;
  if (!order) {
    const scheduledAt = new Date(Date.now() + 24 * 60 * 60_000);
    order = await prisma.order.create({
      data: {
        code: orderCode,
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        scheduledAt,
        pickupAddress: 'Koramangala 5th Block, Bengaluru',
        pickupLatitude: 12.9352,
        pickupLongitude: 77.6245,
        dropAddress: 'Kempegowda International Airport, Bengaluru',
        dropLatitude: 13.1986,
        dropLongitude: 77.7066,
        vehicleNeeded: 'CAR',
        contactName: 'Local B2B Assignment Contact',
        contactPhone: '+919900000203',
        notes: 'Development-only order created for driver-assignment testing.',
        distanceKm: 42.5,
        etaMinutes: 85,
      },
      include: {
        trip: { include: { driver: { select: { driverCode: true, fullName: true } } } },
        vehicle: { select: { vehicleType: true } },
      },
    });
    createdOrder = true;
  }

  if (order.trip) {
    console.log(JSON.stringify({
      orderCode,
      orderStatus: order.status,
      tripCode: order.trip.code,
      tripStatus: order.trip.status,
      driverCode: order.trip.driver.driverCode,
      driverName: order.trip.driver.fullName,
      createdOrder,
      changed: false,
    }, null, 2));
    return;
  }

  const missingFields = [
    ['scheduledAt', order.scheduledAt], ['pickupAddress', order.pickupAddress],
    ['pickupLatitude', order.pickupLatitude], ['pickupLongitude', order.pickupLongitude],
    ['dropAddress', order.dropAddress], ['dropLatitude', order.dropLatitude],
    ['dropLongitude', order.dropLongitude], ['distanceKm', order.distanceKm],
    ['etaMinutes', order.etaMinutes], ['contactName', order.contactName], ['contactPhone', order.contactPhone],
  ].filter(([, value]) => value === null);
  if (missingFields.length > 0) {
    throw new Error(`Order ${orderCode} is missing trip data: ${missingFields.map(([name]) => name).join(', ')}.`);
  }

  const vehicleNeeded = order.vehicle?.vehicleType ?? order.vehicleNeeded;
  if (!vehicleNeeded) {
    throw new Error(`Order ${orderCode} has no vehicle type to match a driver.`);
  }

  const unavailableDate = startOfUtcDay(order.scheduledAt!);
  const drivers = await prisma.driver.findMany({
    where: { status: DriverStatus.ACTIVE, vehicleType: { equals: vehicleNeeded, mode: 'insensitive' } },
    include: {
      unavailableDates: { where: { unavailableDate } },
      trips: { where: { status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] } }, select: { id: true } },
    },
    orderBy: { driverCode: 'asc' },
  });

  let driver = drivers.find((candidate) => candidate.unavailableDates.length === 0 && candidate.trips.length === 0);
  let createdSeedDriver = false;

  if (!driver) {
    const passwordHash = await argon2.hash(
      process.env.SEED_DRIVER_PASSWORD ?? 'DummySeed@20226',
      { type: argon2.argon2id },
    );
    driver = await prisma.driver.upsert({
      where: { driverCode: seedDriverCode },
      update: {},
      create: {
        driverCode: seedDriverCode,
        fullName: 'Local Assignment Seed Driver',
        email: 'assignment-261023-0002@seed.hired.local',
        phone: '+919900000202',
        passwordHash,
        district: 'Bengaluru Urban',
        pincode: '560001',
        locality: 'Koramangala',
        vehicleType: vehicleNeeded,
        vehicleNumber: 'KA01SEED02',
        vehicleModel: 'Local Seed Vehicle',
        status: DriverStatus.ACTIVE,
      },
    });
    createdSeedDriver = true;
  }

  const assignment = await prisma.$transaction(async (tx) => {
    const trip = await tx.trip.create({
      data: {
        code: tripCode,
        orderId: order.id,
        driverId: driver.id,
        status: TripStatus.ASSIGNED,
        scheduledAt: order.scheduledAt!,
        pickupLatitude: order.pickupLatitude!,
        pickupLongitude: order.pickupLongitude!,
        destinationLatitude: order.dropLatitude!,
        destinationLongitude: order.dropLongitude!,
        pickupAddress: order.pickupAddress!,
        dropAddress: order.dropAddress!,
        routeShortLabel: `${order.pickupAddress} → ${order.dropAddress}`,
        company: order.companyId ?? 'Local B2B company',
        vehicleNeeded,
        distanceKm: order.distanceKm!,
        etaMinutes: order.etaMinutes!,
        contactName: order.contactName!,
        contactPhone: order.contactPhone!,
        contactCompanyLabel: 'B2B assignment seed',
        notes: order.notes,
        dropOtp: '261023',
      },
      include: { driver: { select: { driverCode: true, fullName: true } } },
    });
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: { status: OrderStatus.ACCEPTED },
      select: { code: true, status: true },
    });
    return { trip, updatedOrder };
  });

  console.log(JSON.stringify({
    orderCode: assignment.updatedOrder.code,
    orderStatus: assignment.updatedOrder.status,
    tripCode: assignment.trip.code,
    tripStatus: assignment.trip.status,
    driverCode: assignment.trip.driver.driverCode,
    driverName: assignment.trip.driver.fullName,
    createdOrder,
    createdSeedDriver,
    changed: true,
  }, null, 2));
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
