import argon2 from 'argon2';
import dotenv from 'dotenv';
import { OrderSource, OrderStatus, PrismaClient, TripStatus } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();

const driverCode = 'DRV-DRIVER1-001';
const driverEmail = 'driver1.seed@hired.local';
const driverPhone = '+919900000099';
const tripCode = 'DRIVER1-TRIP-001';
const orderCode = 'DRIVER1-ORDER-001';
const dropOtp = '123456';

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Demo seed requires NODE_ENV=development.');
  }

  const driverPassword = process.env.SEED_DRIVER_PASSWORD;
  if (!driverPassword) {
    throw new Error('SEED_DRIVER_PASSWORD is required for the development seed.');
  }

  const now = new Date();
  const scheduledAt = new Date(now.getTime() - 90 * 60_000);
  const startedAt = new Date(now.getTime() - 75 * 60_000);
  const pickupLatitude = 12.9352;
  const pickupLongitude = 77.6245;
  const dropLatitude = 13.1986;
  const dropLongitude = 77.7066;

  const driver = await prisma.driver.upsert({
    where: { driverCode },
    // Preserve changes made while developers test through the shared dev URL.
    update: {},
    create: {
      driverCode,
      fullName: 'Demo Driver 1',
      email: driverEmail,
      phone: driverPhone,
      passwordHash: await argon2.hash(driverPassword, { type: argon2.argon2id }),
      district: 'Bengaluru Urban',
      pincode: '560001',
      locality: 'Koramangala',
      vehicleType: 'Sedan',
      vehicleNumber: 'KA01AB1234',
      vehicleModel: 'Toyota Etios',
      status: 'ACTIVE',
    },
  });

  const order = await prisma.order.upsert({
    where: { code: orderCode },
    update: {},
    create: {
      code: orderCode,
      status: OrderStatus.ACCEPTED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Koramangala 5th Block, Bengaluru',
      pickupLatitude,
      pickupLongitude,
      dropAddress: 'Kempegowda International Airport, Bengaluru',
      dropLatitude,
      dropLongitude,
      scheduledAt,
      vehicleNeeded: 'Sedan',
      contactName: 'Driver 1 Demo Contact',
      contactPhone: '+919900000088',
      notes: 'Demo driver trip for close-trip testing.',
      distanceKm: 42.5,
      etaMinutes: 85,
    },
  });

  const trip = await prisma.trip.upsert({
    where: { code: tripCode },
    update: {},
    create: {
      code: tripCode,
      orderId: order.id,
      driverId: driver.id,
      status: TripStatus.ONGOING,
      scheduledAt,
      pickupLatitude,
      pickupLongitude,
      destinationLatitude: dropLatitude,
      destinationLongitude: dropLongitude,
      pickupAddress: 'Koramangala 5th Block, Bengaluru',
      dropAddress: 'Kempegowda International Airport, Bengaluru',
      routeShortLabel: 'Koramangala → KIA',
      company: 'HireD Driver 1 Demo',
      vehicleNeeded: 'Sedan',
      distanceKm: 42.5,
      etaMinutes: 85,
      contactName: 'Driver 1 Demo Contact',
      contactPhone: '+919900000088',
      contactCompanyLabel: 'HireD Driver 1 Demo',
      notes: 'Demo ongoing trip for close-trip testing.',
      dropOtp,
      startSelfiePath: 'trip-selfies/seed/driver1-trip-001.jpg',
      startClientTimestamp: startedAt,
      startLatitude: pickupLatitude,
      startLongitude: pickupLongitude,
      startedAt,
    },
  });

  console.log('Driver 1 development seed is ready.');
  console.log({
    driverId: driver.id,
    driverCode,
    email: driverEmail,
    tripId: trip.id,
    tripCode,
    status: 'ONGOING',
    dropOtp,
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
