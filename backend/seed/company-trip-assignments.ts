import dotenv from 'dotenv';
import { OrderSource, OrderStatus, PrismaClient, TripStatus } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const companyEmail = 'venkiteshns2001@gmail.com';
const assignedOrderCode = 'B2B-ORDER-ASSIGNED-001';

const futureDate = (hoursAhead: number) => new Date(Date.now() + hoursAhead * 60 * 60_000);

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Company trip assignment seed requires NODE_ENV=development.');
  }

  const company = await prisma.company.findUnique({
    where: { contactEmail: companyEmail },
    select: { id: true, companyName: true },
  });
  if (!company) {
    throw new Error(`Company ${companyEmail} was not found. Run npm run prisma:seed first.`);
  }

  const driver = await prisma.driver.findUnique({
    where: { driverCode: 'DRV-DRIVER2-001' },
    select: { id: true, fullName: true, phone: true, vehicleType: true, vehicleNumber: true },
  });
  if (!driver) {
    throw new Error('Demo driver 2 was not found. Run npm run prisma:seed first.');
  }

  const receivedOrder = await prisma.order.upsert({
    where: { code: 'B2B-ORDER-RECEIVED-001' },
    update: {},
    create: {
      code: 'B2B-ORDER-RECEIVED-001',
      companyId: company.id,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'HSR Layout, Bengaluru',
      pickupLatitude: 12.9116,
      pickupLongitude: 77.6389,
      dropAddress: 'Kempegowda International Airport, Bengaluru',
      dropLatitude: 13.1986,
      dropLongitude: 77.7066,
      scheduledAt: futureDate(6),
      vehicleNeeded: 'SUV',
      contactName: 'B2B Queue Contact',
      contactPhone: '+919900000101',
      notes: 'Awaiting operations review.',
      distanceKm: 43.2,
      etaMinutes: 80,
    },
  });

  const acceptedOrder = await prisma.order.upsert({
    where: { code: 'B2B-ORDER-ACCEPTED-001' },
    update: {},
    create: {
      code: 'B2B-ORDER-ACCEPTED-001',
      companyId: company.id,
      status: OrderStatus.ACCEPTED,
      source: OrderSource.B2B_PORTAL,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Manyata Tech Park, Bengaluru',
      pickupLatitude: 13.0475,
      pickupLongitude: 77.6218,
      dropAddress: 'MG Road Metro Station, Bengaluru',
      dropLatitude: 12.9757,
      dropLongitude: 77.6068,
      scheduledAt: futureDate(8),
      vehicleNeeded: 'Sedan',
      contactName: 'B2B Accepted Contact',
      contactPhone: '+919900000102',
      notes: 'Accepted; driver assignment is pending.',
      distanceKm: 14.6,
      etaMinutes: 40,
    },
  });

  const assignedOrder = await prisma.order.upsert({
    where: { code: assignedOrderCode },
    update: {},
    create: {
      code: assignedOrderCode,
      companyId: company.id,
      status: OrderStatus.ACCEPTED,
      source: OrderSource.B2B_PORTAL,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Koramangala 5th Block, Bengaluru',
      pickupLatitude: 12.9352,
      pickupLongitude: 77.6245,
      dropAddress: 'Electronic City Phase 1, Bengaluru',
      dropLatitude: 12.8399,
      dropLongitude: 77.677,
      scheduledAt: futureDate(10),
      vehicleNeeded: driver.vehicleType ?? 'SUV',
      contactName: 'B2B Assigned Contact',
      contactPhone: '+919900000103',
      notes: 'Accepted and assigned for B2B assignment-response testing.',
      distanceKm: 21.8,
      etaMinutes: 55,
    },
  });

  await prisma.trip.upsert({
    where: { code: 'B2B-TRIP-ASSIGNED-001' },
    update: {},
    create: {
      code: 'B2B-TRIP-ASSIGNED-001',
      orderId: assignedOrder.id,
      driverId: driver.id,
      status: TripStatus.ASSIGNED,
      scheduledAt: assignedOrder.scheduledAt ?? futureDate(10),
      pickupLatitude: 12.9352,
      pickupLongitude: 77.6245,
      destinationLatitude: 12.8399,
      destinationLongitude: 77.677,
      pickupAddress: 'Koramangala 5th Block, Bengaluru',
      dropAddress: 'Electronic City Phase 1, Bengaluru',
      routeShortLabel: 'Koramangala → Electronic City',
      company: company.companyName,
      vehicleNeeded: driver.vehicleType ?? 'SUV',
      distanceKm: 21.8,
      etaMinutes: 55,
      contactName: 'B2B Assigned Contact',
      contactPhone: '+919900000103',
      contactCompanyLabel: company.companyName,
      notes: 'B2B assignment seed trip.',
      dropOtp: '246810',
    },
  });

  console.table([
    { code: receivedOrder.code, status: 'RECEIVED', assignment: 'None' },
    { code: acceptedOrder.code, status: 'ACCEPTED', assignment: 'Pending' },
    { code: assignedOrder.code, status: 'ACCEPTED', assignment: `${driver.fullName} (${driver.vehicleNumber ?? 'vehicle pending'})` },
  ]);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
