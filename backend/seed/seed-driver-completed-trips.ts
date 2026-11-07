import dotenv from 'dotenv';
import {
  PrismaClient,
  TripStatus,
  TripOutcome,
  TripClosedBy,
  TripPayoutStatus,
  Prisma,
} from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();

const TARGET_DRIVER_ID = '3b99de55-2c93-4207-bfc9-265a3b8e73fb';

interface CompletedTripSeedDef {
  code: string;
  company: string;
  scheduledAt: Date;
  startedAt: Date;
  completedAt: Date;
  notes: string;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string;
  vehicleNeeded: string;
  distanceKm: number;
  etaMinutes: number;
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  dropOtp: string;
  tripAmount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  companyShareAmount: number;
  walletCreditAmount: number;
}

// 10 completed trips during previous month (September 2026)
// Dates range across September 2026 with realistic Bengaluru routes & varied random amounts
const seedTrips: CompletedTripSeedDef[] = [
  {
    code: 'TRP-20260904-1011',
    company: 'Apex Logistics Corp',
    scheduledAt: new Date('2026-09-04T03:30:00.000Z'), // 09:00 IST
    startedAt: new Date('2026-09-04T03:35:00.000Z'),
    completedAt: new Date('2026-09-04T04:45:00.000Z'),
    notes: 'Morning cargo dispatch to Whitefield tech zone.',
    pickupAddress: 'Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
    dropAddress: 'ITPL Main Road, Whitefield, Bengaluru, Karnataka 560066',
    routeShortLabel: 'Indiranagar → Whitefield',
    vehicleNeeded: 'Mini Truck',
    distanceKm: 16.5,
    etaMinutes: 65,
    pickupLatitude: 12.9784,
    pickupLongitude: 77.6408,
    destinationLatitude: 12.9854,
    destinationLongitude: 77.7346,
    contactName: 'Rohan Verma',
    contactPhone: '+919876500001',
    contactCompanyLabel: 'Apex Logistics Corp',
    dropOtp: '482910',
    tripAmount: 1250.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 375.0,
    walletCreditAmount: 875.0,
  },
  {
    code: 'TRP-20260907-1012',
    company: 'Nexus Supply Chain',
    scheduledAt: new Date('2026-09-07T05:00:00.000Z'), // 10:30 IST
    startedAt: new Date('2026-09-07T05:05:00.000Z'),
    completedAt: new Date('2026-09-07T06:10:00.000Z'),
    notes: 'Urgent office hardware transfer.',
    pickupAddress: 'Koramangala 4th Block, Bengaluru, Karnataka 560034',
    dropAddress: 'Electronic City Phase 1, Bengaluru, Karnataka 560100',
    routeShortLabel: 'Koramangala → Electronic City',
    vehicleNeeded: 'Van',
    distanceKm: 18.2,
    etaMinutes: 60,
    pickupLatitude: 12.9352,
    pickupLongitude: 77.6245,
    destinationLatitude: 12.8452,
    destinationLongitude: 77.6602,
    contactName: 'Priya Sundaram',
    contactPhone: '+919876500002',
    contactCompanyLabel: 'Nexus Supply Chain',
    dropOtp: '739104',
    tripAmount: 1400.0,
    driverSplitPercent: 75.0,
    companySplitPercent: 25.0,
    companyShareAmount: 350.0,
    walletCreditAmount: 1050.0,
  },
  {
    code: 'TRP-20260910-1013',
    company: 'BlueDart B2B Fleet',
    scheduledAt: new Date('2026-09-10T08:00:00.000Z'), // 13:30 IST
    startedAt: new Date('2026-09-10T08:08:00.000Z'),
    completedAt: new Date('2026-09-10T09:00:00.000Z'),
    notes: 'Retail packages priority delivery.',
    pickupAddress: 'MG Road Metro Station, Bengaluru, Karnataka 560001',
    dropAddress: 'Malleshwaram 8th Cross, Bengaluru, Karnataka 560003',
    routeShortLabel: 'MG Road → Malleshwaram',
    vehicleNeeded: 'CAR',
    distanceKm: 7.8,
    etaMinutes: 45,
    pickupLatitude: 12.9757,
    pickupLongitude: 77.6068,
    destinationLatitude: 13.0031,
    destinationLongitude: 77.5701,
    contactName: 'Sunil Nair',
    contactPhone: '+919876500003',
    contactCompanyLabel: 'BlueDart B2B Fleet',
    dropOtp: '284019',
    tripAmount: 720.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 216.0,
    walletCreditAmount: 504.0,
  },
  {
    code: 'TRP-20260913-1014',
    company: 'Venkitesh Enterprises',
    scheduledAt: new Date('2026-09-13T04:00:00.000Z'), // 09:30 IST
    startedAt: new Date('2026-09-13T04:10:00.000Z'),
    completedAt: new Date('2026-09-13T05:40:00.000Z'),
    notes: 'Airport terminal distribution package.',
    pickupAddress: 'HSR Layout Sector 2, Bengaluru, Karnataka 560102',
    dropAddress: 'Kempegowda International Airport Cargo, Devanahalli, Karnataka 560300',
    routeShortLabel: 'HSR Layout → KIA Airport',
    vehicleNeeded: 'Mini Truck',
    distanceKm: 46.0,
    etaMinutes: 85,
    pickupLatitude: 12.9116,
    pickupLongitude: 77.6474,
    destinationLatitude: 13.1986,
    destinationLongitude: 77.7066,
    contactName: 'Venkitesh N S',
    contactPhone: '+919876500004',
    contactCompanyLabel: 'Venkitesh Enterprises',
    dropOtp: '651239',
    tripAmount: 2600.0,
    driverSplitPercent: 72.0,
    companySplitPercent: 28.0,
    companyShareAmount: 728.0,
    walletCreditAmount: 1872.0,
  },
  {
    code: 'TRP-20260916-1015',
    company: 'FreshDirect Farms',
    scheduledAt: new Date('2026-09-16T01:30:00.000Z'), // 07:00 IST
    startedAt: new Date('2026-09-16T01:35:00.000Z'),
    completedAt: new Date('2026-09-16T02:40:00.000Z'),
    notes: 'Cold storage vegetable crates delivery.',
    pickupAddress: 'Yeshwanthpur APMC Yard, Bengaluru, Karnataka 560022',
    dropAddress: 'Jayanagar 4th Block Complex, Bengaluru, Karnataka 560011',
    routeShortLabel: 'Yeshwanthpur → Jayanagar',
    vehicleNeeded: 'Van',
    distanceKm: 14.8,
    etaMinutes: 55,
    pickupLatitude: 13.0238,
    pickupLongitude: 77.5529,
    destinationLatitude: 12.9250,
    destinationLongitude: 77.5938,
    contactName: 'Kavita Menon',
    contactPhone: '+919876500005',
    contactCompanyLabel: 'FreshDirect Farms',
    dropOtp: '918342',
    tripAmount: 1100.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 330.0,
    walletCreditAmount: 770.0,
  },
  {
    code: 'TRP-20260919-1016',
    company: 'Prime Global Logistics',
    scheduledAt: new Date('2026-09-19T06:30:00.000Z'), // 12:00 IST
    startedAt: new Date('2026-09-19T06:38:00.000Z'),
    completedAt: new Date('2026-09-19T07:50:00.000Z'),
    notes: 'Industrial equipment spares delivery.',
    pickupAddress: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka 560058',
    dropAddress: 'Bannerghatta Road near Meenakshi Mall, Bengaluru, Karnataka 560076',
    routeShortLabel: 'Peenya → Bannerghatta Rd',
    vehicleNeeded: 'Mini Truck',
    distanceKm: 28.5,
    etaMinutes: 70,
    pickupLatitude: 13.0329,
    pickupLongitude: 77.5142,
    destinationLatitude: 12.8765,
    destinationLongitude: 77.5956,
    contactName: 'Amit Saxena',
    contactPhone: '+919876500006',
    contactCompanyLabel: 'Prime Global Logistics',
    dropOtp: '502847',
    tripAmount: 1850.0,
    driverSplitPercent: 75.0,
    companySplitPercent: 25.0,
    companyShareAmount: 462.5,
    walletCreditAmount: 1387.5,
  },
  {
    code: 'TRP-20260921-1017',
    company: 'Apex Logistics Corp',
    scheduledAt: new Date('2026-09-21T09:00:00.000Z'), // 14:30 IST
    startedAt: new Date('2026-09-21T09:06:00.000Z'),
    completedAt: new Date('2026-09-21T10:15:00.000Z'),
    notes: 'Afternoon warehouse transfer.',
    pickupAddress: 'Marathahalli Bridge, Outer Ring Road, Bengaluru, Karnataka 560037',
    dropAddress: 'Hebbal Flyover, Bellary Road, Bengaluru, Karnataka 560024',
    routeShortLabel: 'Marathahalli → Hebbal',
    vehicleNeeded: 'CAR',
    distanceKm: 21.0,
    etaMinutes: 60,
    pickupLatitude: 12.9569,
    pickupLongitude: 77.7011,
    destinationLatitude: 13.0358,
    destinationLongitude: 77.5970,
    contactName: 'Deepak Rao',
    contactPhone: '+919876500007',
    contactCompanyLabel: 'Apex Logistics Corp',
    dropOtp: '319582',
    tripAmount: 950.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 285.0,
    walletCreditAmount: 665.0,
  },
  {
    code: 'TRP-20260924-1018',
    company: 'MediQuick Express',
    scheduledAt: new Date('2026-09-24T02:00:00.000Z'), // 07:30 IST
    startedAt: new Date('2026-09-24T02:05:00.000Z'),
    completedAt: new Date('2026-09-24T03:00:00.000Z'),
    notes: 'Pharmaceutical supply batch dispatched.',
    pickupAddress: 'Rajajinagar 1st Block, Bengaluru, Karnataka 560010',
    dropAddress: 'BTM Layout 2nd Stage, Bengaluru, Karnataka 560076',
    routeShortLabel: 'Rajajinagar → BTM Layout',
    vehicleNeeded: 'Van',
    distanceKm: 15.3,
    etaMinutes: 50,
    pickupLatitude: 12.9982,
    pickupLongitude: 77.5530,
    destinationLatitude: 12.9166,
    destinationLongitude: 77.6101,
    contactName: 'Sneha Patil',
    contactPhone: '+919876500008',
    contactCompanyLabel: 'MediQuick Express',
    dropOtp: '840167',
    tripAmount: 1150.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 345.0,
    walletCreditAmount: 805.0,
  },
  {
    code: 'TRP-20260927-1019',
    company: 'Zenith Retail Warehousing',
    scheduledAt: new Date('2026-09-27T04:30:00.000Z'), // 10:00 IST
    startedAt: new Date('2026-09-27T04:35:00.000Z'),
    completedAt: new Date('2026-09-27T06:05:00.000Z'),
    notes: 'Consumer appliances consignment delivery.',
    pickupAddress: 'Kengeri Satellite Town, Bengaluru, Karnataka 560060',
    dropAddress: 'Sarjapur Road near Wipro Gate, Bengaluru, Karnataka 560035',
    routeShortLabel: 'Kengeri → Sarjapur Road',
    vehicleNeeded: 'Mini Truck',
    distanceKm: 33.4,
    etaMinutes: 80,
    pickupLatitude: 12.9177,
    pickupLongitude: 77.4838,
    destinationLatitude: 12.9110,
    destinationLongitude: 77.6845,
    contactName: 'Vikram Joshi',
    contactPhone: '+919876500009',
    contactCompanyLabel: 'Zenith Retail Warehousing',
    dropOtp: '194726',
    tripAmount: 2100.0,
    driverSplitPercent: 75.0,
    companySplitPercent: 25.0,
    companyShareAmount: 525.0,
    walletCreditAmount: 1575.0,
  },
  {
    code: 'TRP-20260930-1020',
    company: 'Nexus Supply Chain',
    scheduledAt: new Date('2026-09-30T07:15:00.000Z'), // 12:45 IST
    startedAt: new Date('2026-09-30T07:20:00.000Z'),
    completedAt: new Date('2026-09-30T08:30:00.000Z'),
    notes: 'Month-end corporate documentation shipment.',
    pickupAddress: 'Cunningham Road, Vasanth Nagar, Bengaluru, Karnataka 560052',
    dropAddress: 'Bellandur EcoSpace, Outer Ring Road, Bengaluru, Karnataka 560103',
    routeShortLabel: 'Cunningham Rd → Bellandur EcoSpace',
    vehicleNeeded: 'CAR',
    distanceKm: 17.6,
    etaMinutes: 65,
    pickupLatitude: 12.9877,
    pickupLongitude: 77.5925,
    destinationLatitude: 12.9260,
    destinationLongitude: 77.6762,
    contactName: 'Naveen Chandran',
    contactPhone: '+919876500010',
    contactCompanyLabel: 'Nexus Supply Chain',
    dropOtp: '675309',
    tripAmount: 1320.0,
    driverSplitPercent: 70.0,
    companySplitPercent: 30.0,
    companyShareAmount: 396.0,
    walletCreditAmount: 924.0,
  },
];

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Seed script requires NODE_ENV=development.');
  }

  const driver = await prisma.driver.findUnique({
    where: { id: TARGET_DRIVER_ID },
    include: { user: true },
  });

  if (!driver) {
    throw new Error(
      `Driver with id ${TARGET_DRIVER_ID} was not found in the database. Ensure database is populated.`,
    );
  }

  console.log(`Seeding 10 completed trips for driver: ${driver.user.fullName} (${driver.id})`);

  let seededCount = 0;

  for (const item of seedTrips) {
    await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.upsert({
        where: { code: item.code },
        update: {
          driverId: driver.id,
          status: TripStatus.CLOSED,
          scheduledAt: item.scheduledAt,
          company: item.company,
          notes: item.notes,
        },
        create: {
          code: item.code,
          driverId: driver.id,
          status: TripStatus.CLOSED,
          scheduledAt: item.scheduledAt,
          company: item.company,
          notes: item.notes,
        },
      });

      await tx.tripRoute.upsert({
        where: { tripId: trip.id },
        update: {
          pickupLatitude: new Prisma.Decimal(item.pickupLatitude),
          pickupLongitude: new Prisma.Decimal(item.pickupLongitude),
          destinationLatitude: new Prisma.Decimal(item.destinationLatitude),
          destinationLongitude: new Prisma.Decimal(item.destinationLongitude),
          pickupAddress: item.pickupAddress,
          dropAddress: item.dropAddress,
          routeShortLabel: item.routeShortLabel,
          vehicleNeeded: item.vehicleNeeded,
          distanceKm: new Prisma.Decimal(item.distanceKm),
          etaMinutes: item.etaMinutes,
        },
        create: {
          tripId: trip.id,
          pickupLatitude: new Prisma.Decimal(item.pickupLatitude),
          pickupLongitude: new Prisma.Decimal(item.pickupLongitude),
          destinationLatitude: new Prisma.Decimal(item.destinationLatitude),
          destinationLongitude: new Prisma.Decimal(item.destinationLongitude),
          pickupAddress: item.pickupAddress,
          dropAddress: item.dropAddress,
          routeShortLabel: item.routeShortLabel,
          vehicleNeeded: item.vehicleNeeded,
          distanceKm: new Prisma.Decimal(item.distanceKm),
          etaMinutes: item.etaMinutes,
        },
      });

      await tx.tripContact.upsert({
        where: { tripId: trip.id },
        update: {
          contactName: item.contactName,
          contactPhone: item.contactPhone,
          contactCompanyLabel: item.contactCompanyLabel,
        },
        create: {
          tripId: trip.id,
          contactName: item.contactName,
          contactPhone: item.contactPhone,
          contactCompanyLabel: item.contactCompanyLabel,
        },
      });

      await tx.tripExecution.upsert({
        where: { tripId: trip.id },
        update: {
          dropOtp: item.dropOtp,
          startSelfiePath: `trip-selfies/seed/${item.code.toLowerCase()}-start.jpg`,
          closeSelfiePath: `trip-selfies/seed/${item.code.toLowerCase()}-close.jpg`,
          startLatitude: new Prisma.Decimal(item.pickupLatitude),
          startLongitude: new Prisma.Decimal(item.pickupLongitude),
          endLatitude: new Prisma.Decimal(item.destinationLatitude),
          endLongitude: new Prisma.Decimal(item.destinationLongitude),
          startedAt: item.startedAt,
          completedAt: item.completedAt,
          endedAt: item.completedAt,
        },
        create: {
          tripId: trip.id,
          dropOtp: item.dropOtp,
          startSelfiePath: `trip-selfies/seed/${item.code.toLowerCase()}-start.jpg`,
          closeSelfiePath: `trip-selfies/seed/${item.code.toLowerCase()}-close.jpg`,
          startLatitude: new Prisma.Decimal(item.pickupLatitude),
          startLongitude: new Prisma.Decimal(item.pickupLongitude),
          endLatitude: new Prisma.Decimal(item.destinationLatitude),
          endLongitude: new Prisma.Decimal(item.destinationLongitude),
          startedAt: item.startedAt,
          completedAt: item.completedAt,
          endedAt: item.completedAt,
        },
      });

      await tx.tripClosure.upsert({
        where: { tripId: trip.id },
        update: {
          outcome: TripOutcome.COMPLETED,
          closedBy: TripClosedBy.DRIVER,
          closureNote: 'Completed successfully via OTP verification.',
          closureNotedAt: item.completedAt,
        },
        create: {
          tripId: trip.id,
          outcome: TripOutcome.COMPLETED,
          closedBy: TripClosedBy.DRIVER,
          closureNote: 'Completed successfully via OTP verification.',
          closureNotedAt: item.completedAt,
        },
      });

      await tx.tripCommercial.upsert({
        where: { tripId: trip.id },
        update: {
          tripAmount: new Prisma.Decimal(item.tripAmount),
          driverSplitPercent: new Prisma.Decimal(item.driverSplitPercent),
          companySplitPercent: new Prisma.Decimal(item.companySplitPercent),
          companyShareAmount: new Prisma.Decimal(item.companyShareAmount),
          walletCreditAmount: new Prisma.Decimal(item.walletCreditAmount),
          payoutStatus: TripPayoutStatus.CREDITED,
          payoutCreditedAt: item.completedAt,
        },
        create: {
          tripId: trip.id,
          tripAmount: new Prisma.Decimal(item.tripAmount),
          driverSplitPercent: new Prisma.Decimal(item.driverSplitPercent),
          companySplitPercent: new Prisma.Decimal(item.companySplitPercent),
          companyShareAmount: new Prisma.Decimal(item.companyShareAmount),
          walletCreditAmount: new Prisma.Decimal(item.walletCreditAmount),
          payoutStatus: TripPayoutStatus.CREDITED,
          payoutCreditedAt: item.completedAt,
        },
      });
    });

    seededCount++;
    console.log(`[${seededCount}/10] Seeded trip ${item.code} - ₹${item.walletCreditAmount}`);
  }

  console.log(`\nSuccessfully seeded ${seededCount} completed trips for driver ${driver.user.fullName}!`);
}

main()
  .catch((err) => {
    console.error('Failed to seed trips:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
