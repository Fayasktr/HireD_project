import crypto from 'node:crypto';
import dotenv from 'dotenv';
import {
  PrismaClient,
  Prisma,
  OrderStatus,
  OrderSource,
  TripStatus,
  TripOutcome,
  TripClosedBy,
  TripPayoutStatus,
  TripExpenseType,
  TripExpenseStatus,
  StatementStatus,
  VehicleTransmission,
  VehicleFuelType,
  VehicleCategory,
} from '@prisma/client';

// load env
dotenv.config();

const prisma = new PrismaClient();

// routes data
const keralaRoutes = [
  {
    pickupAddress: 'Marine Drive, Shanmugham Road, Kochi, Kerala 682031',
    pickupLat: 9.9816,
    pickupLng: 76.2753,
    dropAddress: 'Cochin International Airport (COK), Nedumbassery, Ernakulam 683111',
    dropLat: 10.1518,
    dropLng: 76.393,
    distanceKm: 28.5,
    etaMinutes: 45,
  },
  {
    pickupAddress: 'Infopark Phase 1, Kakkanad, Kochi, Kerala 682042',
    pickupLat: 10.0104,
    pickupLng: 76.3639,
    dropAddress: 'Lulu International Shopping Mall, Edappally, Kochi 682024',
    dropLat: 10.0284,
    dropLng: 76.3079,
    distanceKm: 11.2,
    etaMinutes: 25,
  },
  {
    pickupAddress: 'Aluva Metro Station, Subhash Nagar, Aluva, Kerala 683101',
    pickupLat: 10.1099,
    pickupLng: 76.3533,
    dropAddress: 'MG Road Metro Station, Shenoys, Ernakulam 682035',
    dropLat: 9.9723,
    dropLng: 76.2829,
    distanceKm: 19.8,
    etaMinutes: 38,
  },
  {
    pickupAddress: 'Fort Kochi Beach Promenade, Fort Kochi, Kochi 682001',
    pickupLat: 9.9658,
    pickupLng: 76.2421,
    dropAddress: 'Vyttila Mobility Hub, Kaniyampuzha Road, Vyttila, Kochi 682019',
    dropLat: 9.9678,
    dropLng: 76.3211,
    distanceKm: 16.4,
    etaMinutes: 32,
  },
  {
    pickupAddress: 'Premier Junction, North Kalamassery, Kalamassery 683104',
    pickupLat: 10.0543,
    pickupLng: 76.3282,
    dropAddress: 'Aroor Industrial Area, National Highway 66, Aroor, Kerala 688534',
    dropLat: 9.8732,
    dropLng: 76.3051,
    distanceKm: 22.1,
    etaMinutes: 40,
  },
  {
    pickupAddress: 'Civil Station, Kakkanad, Kochi, Kerala 682030',
    pickupLat: 10.0182,
    pickupLng: 76.3512,
    dropAddress: 'Statue Junction, Hill Palace Road, Tripunithura, Kochi 682301',
    dropLat: 9.9482,
    dropLng: 76.3478,
    distanceKm: 12.0,
    etaMinutes: 28,
  },
  {
    pickupAddress: 'Panampilly Nagar Main Avenue, Kadavanthra, Kochi 682036',
    pickupLat: 9.9612,
    pickupLng: 76.2934,
    dropAddress: 'Angamaly Railway Station Road, Angamaly, Kerala 683572',
    dropLat: 10.1983,
    dropLng: 76.3855,
    distanceKm: 34.2,
    etaMinutes: 50,
  },
  {
    pickupAddress: 'Willingdon Island Wharf, Port Trust Road, Kochi 682009',
    pickupLat: 9.9452,
    pickupLng: 76.2721,
    dropAddress: 'Cherai Beach Road, Vypin, Kochi, Kerala 683514',
    dropLat: 10.1415,
    dropLng: 76.1785,
    distanceKm: 31.0,
    etaMinutes: 55,
  },
  {
    pickupAddress: 'North Paravur Municipal Junction, Paravur, Kerala 683513',
    pickupLat: 10.1465,
    pickupLng: 76.2289,
    dropAddress: 'Infopark Expressway, Infopark Phase 2, Kakkanad 682030',
    dropLat: 10.0104,
    dropLng: 76.3639,
    distanceKm: 24.6,
    etaMinutes: 42,
  },
  {
    pickupAddress: 'Edappally Toll Tollgate, NH 544, Edappally, Kochi 682024',
    pickupLat: 10.0245,
    pickupLng: 76.3112,
    dropAddress: 'Jawaharlal Nehru International Stadium, Kaloor, Kochi 682017',
    dropLat: 9.9982,
    dropLng: 76.3001,
    distanceKm: 6.5,
    etaMinutes: 15,
  },
];

// expenses pool
const sampleExpenses = [
  { type: TripExpenseType.FUEL, amount: 450, description: 'Fuel top-up 4.5L' },
  { type: TripExpenseType.TOLL, amount: 110, description: 'National Highway toll' },
  { type: TripExpenseType.PARKING, amount: 80, description: 'Airport terminal entry parking' },
  { type: TripExpenseType.FOOD, amount: 150, description: 'Driver refreshment meal' },
  { type: TripExpenseType.TOLL, amount: 65, description: 'Bridge toll gate' },
  { type: TripExpenseType.FUEL, amount: 600, description: 'Diesel refill 6L' },
  { type: TripExpenseType.PARKING, amount: 50, description: 'Commercial complex parking' },
];

async function seedCompanySeptemberTrips(
  company: {
    id: string;
    companyName: string;
    contactPerson: string;
    driverSplitPercent: Prisma.Decimal;
    companySplitPercent: Prisma.Decimal;
    user?: { phone: string | null } | null;
  },
  driver: {
    id: string;
    driverCode: string;
    user?: { fullName: string | null } | null;
  },
  admin: { userId: string },
  tripCount: number,
  codePrefix: string
) {
  console.log(`\nSeeding ${tripCount} September trips for ${company.companyName}...`);

  // ensure vehicle
  let vehicle = await prisma.companyVehicle.findFirst({
    where: { companyId: company.id },
  });

  if (!vehicle) {
    vehicle = await prisma.companyVehicle.create({
      data: {
        companyId: company.id,
        makeAndModel: 'Toyota Innova Crysta',
        registrationNumber: `KL-07-${codePrefix}-1001`,
        transmission: VehicleTransmission.MANUAL,
        fuelType: VehicleFuelType.DIESEL,
        vehicleType: VehicleCategory.CAR,
        isAvailable: true,
      },
    });
  }

  // prices list
  const basePrices = [
    1250, 1400, 1650, 1800, 1950, 2100, 2250, 2400, 2600, 2750,
    2900, 3100, 3250, 3400, 3600, 1500, 1750, 2050, 2350, 2550,
    2850, 3050, 3300, 3500, 3750,
  ];

  const driverSplitPct = Number(company.driverSplitPercent) || 35;
  const companySplitPct = Number(company.companySplitPercent) || 65;

  const createdTripRecords = [];

  for (let i = 0; i < tripCount; i++) {
    const routeInfo = keralaRoutes[i % keralaRoutes.length];
    const day = Math.min(30, Math.max(1, Math.floor((i * 29) / tripCount) + 1));
    const dayStr = String(day).padStart(2, '0');
    const seqStr = String(i + 1).padStart(4, '0');

    const scheduledDate = new Date(`2026-09-${dayStr}T09:00:00.000Z`);
    const startedDate = new Date(`2026-09-${dayStr}T09:10:00.000Z`);
    const completedMinutes = routeInfo.etaMinutes + 15;
    const completedDate = new Date(startedDate.getTime() + completedMinutes * 60 * 1000);

    const price = basePrices[i % basePrices.length];
    const tripAmountCents = price * 100;
    const driverShareCents = Math.round((tripAmountCents * driverSplitPct) / 100);
    const companyShareCents = tripAmountCents - driverShareCents;

    const tripAmount = (tripAmountCents / 100).toFixed(2);
    const driverShare = (driverShareCents / 100).toFixed(2);
    const companyShare = (companyShareCents / 100).toFixed(2);

    const orderCode = `ORD-2609${dayStr}-${codePrefix}${seqStr}`;
    const tripCode = `TRP-2609${dayStr}-${codePrefix}${seqStr}`;
    const otp = String(1000 + ((i * 37) % 9000));

    // create order and trip
    const order = await prisma.order.create({
      data: {
        code: orderCode,
        status: OrderStatus.COMPLETED,
        source: OrderSource.B2B_PORTAL,
        companyId: company.id,
        tripType: 'POINT_TO_POINT',
        notes: `B2B Delivery ${i + 1}`,
        deliveryOtp: otp,
        createdAt: scheduledDate,
        updatedAt: completedDate,
        route: {
          create: {
            pickupAddress: routeInfo.pickupAddress,
            pickupLatitude: new Prisma.Decimal(routeInfo.pickupLat),
            pickupLongitude: new Prisma.Decimal(routeInfo.pickupLng),
            dropAddress: routeInfo.dropAddress,
            dropLatitude: new Prisma.Decimal(routeInfo.dropLat),
            dropLongitude: new Prisma.Decimal(routeInfo.dropLng),
            scheduledAt: scheduledDate,
            distanceKm: new Prisma.Decimal(routeInfo.distanceKm),
            etaMinutes: routeInfo.etaMinutes,
          },
        },
        vehicleRequirement: {
          create: {
            vehicleId: vehicle.id,
            vehicleNeeded: 'car',
            automatic: false,
            isElectric: false,
          },
        },
        fare: {
          create: {
            amount: new Prisma.Decimal(tripAmount),
            fareConfirmedAt: scheduledDate,
          },
        },
        contact: {
          create: {
            contactName: company.contactPerson,
            contactPhone: company.user?.phone || '+919876543210',
          },
        },
      },
    });

    const trip = await prisma.trip.create({
      data: {
        code: tripCode,
        orderId: order.id,
        driverId: driver.id,
        status: TripStatus.CLOSED,
        scheduledAt: scheduledDate,
        company: company.companyName,
        notes: `Commercial Run ${i + 1}`,
        createdAt: scheduledDate,
        updatedAt: completedDate,
        route: {
          create: {
            pickupAddress: routeInfo.pickupAddress,
            pickupLatitude: new Prisma.Decimal(routeInfo.pickupLat),
            pickupLongitude: new Prisma.Decimal(routeInfo.pickupLng),
            destinationLatitude: new Prisma.Decimal(routeInfo.dropLat),
            destinationLongitude: new Prisma.Decimal(routeInfo.dropLng),
            dropAddress: routeInfo.dropAddress,
            routeShortLabel: `${routeInfo.pickupAddress.slice(0, 30)} to ${routeInfo.dropAddress.slice(0, 30)}`,
            vehicleNeeded: 'car',
            distanceKm: new Prisma.Decimal(routeInfo.distanceKm),
            etaMinutes: routeInfo.etaMinutes,
          },
        },
        contact: {
          create: {
            contactName: company.contactPerson,
            contactPhone: company.user?.phone || '+919876543210',
            contactCompanyLabel: company.companyName,
          },
        },
        execution: {
          create: {
            dropOtp: otp,
            startLatitude: new Prisma.Decimal(routeInfo.pickupLat),
            startLongitude: new Prisma.Decimal(routeInfo.pickupLng),
            endLatitude: new Prisma.Decimal(routeInfo.dropLat),
            endLongitude: new Prisma.Decimal(routeInfo.dropLng),
            startedAt: startedDate,
            completedAt: completedDate,
            endedAt: completedDate,
          },
        },
        closure: {
          create: {
            outcome: TripOutcome.COMPLETED,
            closedBy: TripClosedBy.DRIVER,
            closureNote: 'Delivered successfully and OTP validated',
            closureNotedAt: completedDate,
          },
        },
        commercial: {
          create: {
            tripAmount: new Prisma.Decimal(tripAmount),
            driverSplitPercent: new Prisma.Decimal(driverSplitPct),
            companySplitPercent: new Prisma.Decimal(companySplitPct),
            companyShareAmount: new Prisma.Decimal(companyShare),
            walletCreditAmount: new Prisma.Decimal(driverShare),
            payoutStatus: TripPayoutStatus.SETTLED,
            payoutCreditedAt: completedDate,
            settledPayoutAt: completedDate,
          },
        },
      },
    });

    // attach expenses to some trips
    const tripExpensesData: Array<{ type: TripExpenseType; amount: number; description: string }> = [];
    if (i % 2 === 0) {
      const exp1 = sampleExpenses[i % sampleExpenses.length];
      const createdExp = await prisma.tripExpense.create({
        data: {
          tripId: trip.id,
          driverId: driver.id,
          type: exp1.type,
          amount: new Prisma.Decimal(exp1.amount),
          approvedAmount: new Prisma.Decimal(exp1.amount),
          description: exp1.description,
          status: TripExpenseStatus.APPROVED,
          reviewedBy: admin.userId,
          reviewedAt: completedDate,
          createdAt: completedDate,
        },
      });
      tripExpensesData.push({ type: exp1.type, amount: exp1.amount, description: exp1.description });

      if (i % 4 === 0) {
        const exp2 = sampleExpenses[(i + 3) % sampleExpenses.length];
        await prisma.tripExpense.create({
          data: {
            tripId: trip.id,
            driverId: driver.id,
            type: exp2.type,
            amount: new Prisma.Decimal(exp2.amount),
            approvedAmount: new Prisma.Decimal(exp2.amount),
            description: exp2.description,
            status: TripExpenseStatus.APPROVED,
            reviewedBy: admin.userId,
            reviewedAt: completedDate,
            createdAt: completedDate,
          },
        });
        tripExpensesData.push({ type: exp2.type, amount: exp2.amount, description: exp2.description });
      }
    }

    const tripExpenseTotal = tripExpensesData.reduce((sum, e) => sum + e.amount, 0);

    createdTripRecords.push({
      tripId: trip.id,
      tripCode: trip.code,
      tripAmount,
      driverShare,
      companyShare,
      driverSplitPct: driverSplitPct.toFixed(2),
      companySplitPct: companySplitPct.toFixed(2),
      completedAt: completedDate,
      expenseTotal: tripExpenseTotal,
      expensesJson: tripExpensesData,
    });
  }

  // create statement
  const totalTripAmountCents = createdTripRecords.reduce(
    (sum, t) => sum + Math.round(Number(t.tripAmount) * 100),
    0
  );
  const totalDriverShareCents = createdTripRecords.reduce(
    (sum, t) => sum + Math.round(Number(t.driverShare) * 100),
    0
  );
  const totalCompanyShareCents = createdTripRecords.reduce(
    (sum, t) => sum + Math.round(Number(t.companyShare) * 100),
    0
  );
  const totalExpensesCents = createdTripRecords.reduce(
    (sum, t) => sum + Math.round(t.expenseTotal * 100),
    0
  );

  const hash = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  const statementNumber = `STMT-202609-${codePrefix}${hash.slice(0, 6)}`;

  // check existing statement
  const existingStmt = await prisma.statement.findUnique({
    where: {
      companyId_month: {
        companyId: company.id,
        month: '2026-09',
      },
    },
  });

  if (existingStmt) {
    await prisma.statement.delete({ where: { id: existingStmt.id } });
  }

  const statement = await prisma.statement.create({
    data: {
      statementNumber,
      companyId: company.id,
      month: '2026-09',
      status: StatementStatus.PUBLISHED,
      totalTripAmount: new Prisma.Decimal((totalTripAmountCents / 100).toFixed(2)),
      totalDriverShare: new Prisma.Decimal((totalDriverShareCents / 100).toFixed(2)),
      totalCompanyShare: new Prisma.Decimal((totalCompanyShareCents / 100).toFixed(2)),
      totalExpenses: new Prisma.Decimal((totalExpensesCents / 100).toFixed(2)),
      tripsCount: createdTripRecords.length,
      creatorAdminId: admin.userId,
      firstApproverAdminId: admin.userId,
      verifierAdminId: admin.userId,
      firstVerifiedAt: new Date('2026-10-01T10:00:00.000Z'),
      secondVerifiedAt: new Date('2026-10-01T11:30:00.000Z'),
      publishedAt: new Date('2026-10-01T12:00:00.000Z'),
      notes: `September 2026 Monthly Statement - ${company.companyName}`,
      lineItems: {
        create: createdTripRecords.map((t) => ({
          tripId: t.tripId,
          tripCode: t.tripCode,
          driverId: driver.id,
          driverName: driver.user?.fullName || 'Bharath OS',
          driverCode: driver.driverCode,
          tripAmount: new Prisma.Decimal(t.tripAmount),
          driverSplitPercent: new Prisma.Decimal(t.driverSplitPct),
          companySplitPercent: new Prisma.Decimal(t.companySplitPct),
          driverShare: new Prisma.Decimal(t.driverShare),
          companyShare: new Prisma.Decimal(t.companyShare),
          expenseAmount: new Prisma.Decimal(t.expenseTotal.toFixed(2)),
          expenses: t.expensesJson,
          completedAt: t.completedAt,
        })),
      },
    },
  });

  console.log(`Created statement ${statement.statementNumber} (${statement.status})`);
  console.log(`- Trips: ${statement.tripsCount}`);
  console.log(`- Total Trip Amount: ₹${statement.totalTripAmount}`);
  console.log(`- Total Driver Share: ₹${statement.totalDriverShare}`);
  console.log(`- Total Company Share: ₹${statement.totalCompanyShare}`);
  console.log(`- Total Approved Expenses: ₹${statement.totalExpenses}`);
}

async function main() {
  console.log('Starting September Trips & Statement Seed...');

  // get companies
  const companies = await prisma.company.findMany({
    include: {
      user: { select: { phone: true } },
    },
  });

  // get driver
  const driver = await prisma.driver.findUnique({
    where: { driverCode: 'DRV-ED2B42A0' },
    include: {
      user: { select: { fullName: true } },
    },
  });

  if (!driver) {
    throw new Error('Driver DRV-ED2B42A0 not found.');
  }

  // get admin
  const admin = await prisma.admin.findFirst();
  if (!admin) {
    throw new Error('Admin not found.');
  }

  // primary company: VK Logistics
  const vkLogistics = companies.find((c) => c.companyName === 'VK Logistics') || companies[0];
  await seedCompanySeptemberTrips(vkLogistics, driver, admin, 25, 'VK');

  // other companies
  const otherCompanies = companies.filter((c) => c.id !== vkLogistics.id);
  const prefixes = ['BM', 'BB'];
  for (let i = 0; i < otherCompanies.length; i++) {
    const comp = otherCompanies[i];
    await seedCompanySeptemberTrips(comp, driver, admin, 20, prefixes[i] || `C${i}`);
  }

  console.log('\nAll September orders, trips, expenses, and statements seeded successfully.');
}

main()
  .catch((err) => {
    console.error('Seed execution error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
