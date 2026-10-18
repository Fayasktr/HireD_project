import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

const prisma = new PrismaClient();
const driverCode = 'DRV-DRIVER1-001';
const driverEmail = 'driver1.seed@hired.local';
const driverPhone = '+919900000099';
const tripCode = 'DRIVER1-TRIP-001';
const orderCode = 'DRIVER1-ORDER-001';
const driver1CodePrefix = 'DRIVER1-';

function relativeDate(days: number, hour: number, minute = 0): Date {
  const value = new Date();
  value.setDate(value.getDate() + days);
  value.setHours(hour, minute, 0, 0);
  return value;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Local reset seed requires NODE_ENV=development.');
  }

  const driverPassword = process.env.SEED_DRIVER_PASSWORD;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!driverPassword || !adminPassword) {
    throw new Error('SEED_DRIVER_PASSWORD and SEED_ADMIN_PASSWORD are required for the local reset seed.');
  }

  const seedPasswordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
  const driverPasswordHash = await argon2.hash(driverPassword, { type: argon2.argon2id });

  await prisma.$transaction(async (tx) => {
    // This seed owns only Driver 1's explicit seed identifiers, so rerunning it is safe.
    await tx.$executeRaw`DELETE FROM "trip_expenses" WHERE "trip_id" IN (SELECT "id" FROM "trips" WHERE "driver_id" IN (SELECT "id" FROM "drivers" WHERE "driver_code" = ${driverCode}))`;
    await tx.$executeRaw`DELETE FROM "trips" WHERE "driver_id" IN (SELECT "id" FROM "drivers" WHERE "driver_code" = ${driverCode})`;
    await tx.order.deleteMany({ where: { code: { startsWith: driver1CodePrefix } } });
    await tx.driver.deleteMany({ where: { driverCode } });
    await tx.user.deleteMany({ where: { email: 'seed.operations@hired.local' } });

    await tx.user.create({
      data: {
        email: 'seed.operations@hired.local',
        phone: '+919000000099',
        passwordHash: seedPasswordHash,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
      },
    });

    const driver = await tx.driver.create({
      data: {
        driverCode,
        fullName: 'Demo Driver 1',
        email: driverEmail,
        phone: driverPhone,
        passwordHash: driverPasswordHash,
        district: 'Ernakulam',
        pincode: '682030',
        locality: 'Kakkanad',
        vehicleType: 'Mini Truck',
        vehicleNumber: 'KL-07-CQ-4123',
        vehicleModel: 'Tata Ace Gold',
        status: 'ACTIVE',
      },
    });

    const createOrderTrip = async (input: {
      tripCode: string;
      orderCode: string;
      status: 'ASSIGNED' | 'ONGOING' | 'CLOSED';
      scheduledAt: Date;
      pickupAddress: string;
      dropAddress: string;
      pickup: [number, number];
      drop: [number, number];
      distanceKm: string;
      etaMinutes: number;
      credit?: string;
      startedAt?: Date;
      completedAt?: Date;
      dropOtp?: string;
    }) => {
      const order = await tx.order.create({
        data: {
          code: input.orderCode,
          status: 'ACCEPTED',
          source: 'B2B_PORTAL',
          pickupAddress: input.pickupAddress,
          pickupLatitude: input.pickup[0],
          pickupLongitude: input.pickup[1],
          dropAddress: input.dropAddress,
          dropLatitude: input.drop[0],
          dropLongitude: input.drop[1],
          scheduledAt: input.scheduledAt,
          vehicleNeeded: 'Mini Truck',
          contactName: 'Nisha Mathew',
          contactPhone: '+919000000010',
          notes: 'Local development seed order',
          distanceKm: input.distanceKm,
          etaMinutes: input.etaMinutes,
        },
      });

      return tx.trip.create({
        data: {
          code: input.tripCode,
          orderId: order.id,
          driverId: driver.id,
          status: input.status,
          scheduledAt: input.scheduledAt,
          pickupLatitude: input.pickup[0],
          pickupLongitude: input.pickup[1],
          destinationLatitude: input.drop[0],
          destinationLongitude: input.drop[1],
          pickupAddress: input.pickupAddress,
          dropAddress: input.dropAddress,
          routeShortLabel: `${input.pickupAddress.split(',')[0]} → ${input.dropAddress.split(',')[0]}`,
          company: 'HireD Demo Logistics',
          vehicleNeeded: 'Mini Truck',
          distanceKm: input.distanceKm,
          etaMinutes: input.etaMinutes,
          contactName: 'Nisha Mathew',
          contactPhone: '+919000000010',
          contactCompanyLabel: 'HireD Demo Logistics',
          notes: 'Local development seed trip',
          dropOtp: input.dropOtp,
          startedAt: input.startedAt,
          completedAt: input.completedAt,
          walletCreditAmount: input.credit,
        },
      });
    };

    const olderClosedTrip = await createOrderTrip({
      tripCode, orderCode, status: 'CLOSED', scheduledAt: relativeDate(-12, 9),
      pickupAddress: 'Edappally, Kochi', dropAddress: 'Fort Kochi, Kochi',
      pickup: [10.0261, 76.3083], drop: [9.9656, 76.2427], distanceKm: '18.40', etaMinutes: 52,
      credit: '1020.00', startedAt: relativeDate(-12, 9, 12), completedAt: relativeDate(-12, 10, 8),
    });
    const closedTrip = await createOrderTrip({
      tripCode: 'DRIVER1-TRIP-002', orderCode: 'DRIVER1-ORDER-002', status: 'CLOSED', scheduledAt: relativeDate(-7, 11),
      pickupAddress: 'Marine Drive, Kochi', dropAddress: 'Infopark, Kochi',
      pickup: [9.9816, 76.2761], drop: [10.0124, 76.3647], distanceKm: '15.70', etaMinutes: 46,
      credit: '855.00', startedAt: relativeDate(-7, 11, 8), completedAt: relativeDate(-7, 12, 2),
    });
    const recentClosedTrip = await createOrderTrip({
      tripCode: 'DRIVER1-TRIP-003', orderCode: 'DRIVER1-ORDER-003', status: 'CLOSED', scheduledAt: relativeDate(-2, 8),
      pickupAddress: 'Vyttila Hub, Kochi', dropAddress: 'Kochi Port, Willingdon Island',
      pickup: [9.9671, 76.3186], drop: [9.9419, 76.2669], distanceKm: '12.10', etaMinutes: 38,
      credit: '1260.00', startedAt: relativeDate(-2, 8, 15), completedAt: relativeDate(-2, 9, 5),
    });
    const ongoingTrip = await createOrderTrip({
      tripCode: 'DRIVER1-TRIP-004', orderCode: 'DRIVER1-ORDER-004', status: 'ONGOING', scheduledAt: relativeDate(-1, 10),
      pickupAddress: 'Kalamassery, Kochi', dropAddress: 'Aluva Metro Station, Aluva',
      pickup: [10.0526, 76.3151], drop: [10.1076, 76.3516], distanceKm: '13.80', etaMinutes: 42,
      startedAt: relativeDate(-1, 10, 20), dropOtp: '482915',
    });
    await createOrderTrip({
      tripCode: 'DRIVER1-TRIP-005', orderCode: 'DRIVER1-ORDER-005', status: 'ASSIGNED', scheduledAt: relativeDate(1, 9),
      pickupAddress: 'Palarivattom, Kochi', dropAddress: 'Kakkanad Civil Station, Kochi',
      pickup: [9.9945, 76.3021], drop: [10.0449, 76.3317], distanceKm: '10.60', etaMinutes: 35,
      dropOtp: '731604',
    });

    await tx.tripExpense.createMany({
      data: [
        { tripId: olderClosedTrip.id, driverId: driver.id, type: 'TOLL', amount: '90.00', description: 'Vallarpadam toll' },
        { tripId: closedTrip.id, driverId: driver.id, type: 'FUEL', amount: '500.00', description: 'Fuel top-up' },
        { tripId: recentClosedTrip.id, driverId: driver.id, type: 'PARKING', amount: '60.00', description: 'Port parking' },
        { tripId: ongoingTrip.id, driverId: driver.id, type: 'FOOD', amount: '120.00', description: 'Driver meal' },
      ],
    });

  });

  console.log('Local wallet/dashboard seed created.');
  console.log(`Driver login email: ${driverEmail}`);
  console.log('Admin login email: seed.operations@hired.local');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
