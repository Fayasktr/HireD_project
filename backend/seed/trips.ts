import dotenv from 'dotenv';
import { OrderSource, OrderStatus, PrismaClient, TripStatus } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000);

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Demo seed requires NODE_ENV=development.');
  }

  const driver = await prisma.driver.findFirst({
    where: { status: 'ACTIVE', driverCode: { not: 'DRV-SEED-001' } },
    orderBy: { createdAt: 'asc' },
  });
  if (!driver) throw new Error('No existing active driver is available for trip seeding.');

  const trips = [
    {
      code: 'SEED-TRIP-001',
      status: TripStatus.ONGOING,
      dropOtp: '482193',
      scheduledAt: minutesFromNow(-75),
      startedAt: minutesFromNow(-60),
      pickupAddress: 'Koramangala 5th Block, Bengaluru',
      dropAddress: 'Kempegowda International Airport, Bengaluru',
      routeShortLabel: 'Koramangala → KIA',
      company: 'HireD Demo Logistics',
      vehicleNeeded: 'Sedan',
      distanceKm: 42.5,
      etaMinutes: 85,
      contactName: 'Ananya Rao',
      contactPhone: '+919900000001',
      contactCompanyLabel: 'HireD Demo Logistics',
      notes: 'Demo ongoing trip for expense and completion flows.',
    },
    {
      code: 'SEED-TRIP-002',
      status: TripStatus.ASSIGNED,
      dropOtp: '639427',
      scheduledAt: minutesFromNow(-15),
      startedAt: null,
      pickupAddress: 'Indiranagar Metro Station, Bengaluru',
      dropAddress: 'Electronic City Phase 1, Bengaluru',
      routeShortLabel: 'Indiranagar → Electronic City',
      company: 'HireD Demo Logistics',
      vehicleNeeded: 'SUV',
      distanceKm: 22.8,
      etaMinutes: 55,
      contactName: 'Vikram Shah',
      contactPhone: '+919900000002',
      contactCompanyLabel: 'HireD Demo Logistics',
      notes: 'Demo assigned trip ready for the start-trip flow.',
    },
    {
      code: 'SEED-TRIP-003',
      status: TripStatus.ASSIGNED,
      dropOtp: '175864',
      scheduledAt: minutesFromNow(90),
      startedAt: null,
      pickupAddress: 'Whitefield Main Road, Bengaluru',
      dropAddress: 'MG Road Metro Station, Bengaluru',
      routeShortLabel: 'Whitefield → MG Road',
      company: 'HireD Demo Logistics',
      vehicleNeeded: 'Traveller',
      distanceKm: 18.6,
      etaMinutes: 50,
      contactName: 'Neha Kapoor',
      contactPhone: '+919900000003',
      contactCompanyLabel: 'HireD Demo Logistics',
      notes: 'Demo upcoming assigned trip.',
    },
  ];

  for (const trip of trips) {
    const pickupLatitude = 12.9352;
    const pickupLongitude = 77.6245;
    const dropLatitude = trip.code === 'SEED-TRIP-001' ? 13.1986 : 12.8399;
    const dropLongitude = trip.code === 'SEED-TRIP-001' ? 77.7066 : 77.677;
    const order = await prisma.order.upsert({
      where: { code: trip.code.replace('TRIP', 'ORDER') },
      update: {
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        pickupAddress: trip.pickupAddress,
        pickupLatitude,
        pickupLongitude,
        dropAddress: trip.dropAddress,
        dropLatitude,
        dropLongitude,
        scheduledAt: trip.scheduledAt,
        vehicleNeeded: trip.vehicleNeeded,
        contactName: trip.contactName,
        contactPhone: trip.contactPhone,
        notes: trip.notes,
        distanceKm: trip.distanceKm,
        etaMinutes: trip.etaMinutes,
      },
      create: {
        code: trip.code.replace('TRIP', 'ORDER'),
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        pickupAddress: trip.pickupAddress,
        pickupLatitude,
        pickupLongitude,
        dropAddress: trip.dropAddress,
        dropLatitude,
        dropLongitude,
        scheduledAt: trip.scheduledAt,
        vehicleNeeded: trip.vehicleNeeded,
        contactName: trip.contactName,
        contactPhone: trip.contactPhone,
        notes: trip.notes,
        distanceKm: trip.distanceKm,
        etaMinutes: trip.etaMinutes,
      },
    });

    await prisma.trip.upsert({
      where: { code: trip.code },
      update: { ...trip, driverId: driver.id, orderId: order.id },
      create: {
        ...trip,
        driverId: driver.id,
        orderId: order.id,
        pickupLatitude,
        pickupLongitude,
        destinationLatitude: dropLatitude,
        destinationLongitude: dropLongitude,
      },
    });
  }

  console.log(`Seeded ${trips.length} trips for existing driver ${driver.fullName} (${driver.id}).`);
  console.table(trips.map(({ code, dropOtp }) => ({ tripCode: code, dropOtp })));
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
