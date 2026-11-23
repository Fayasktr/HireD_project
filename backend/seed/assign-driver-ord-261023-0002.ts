import {
  DriverFuelCapability,
  DriverGearCapability,
  DriverStatus,
  DriverVehicleCapability,
  OrderSource,
  OrderStatus,
  PrismaClient,
  TripStatus,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../src/shared/database/prisma.js';
import { ensureDriverProfile } from './seed-helpers.js';

const TARGET_ORDER_CODE = 'ORD-261023-0002';
const TARGET_TRIP_CODE = 'TRIP-261023-0002';

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function mapVehicleCapability(value: string | null | undefined): DriverVehicleCapability {
  const upper = (value ?? '').trim().toUpperCase();
  if (upper.includes('PICKUP')) return DriverVehicleCapability.PICKUP;
  if (upper.includes('TRAVELLER')) return DriverVehicleCapability.TRAVELLER;
  if (upper.includes('VAN')) return DriverVehicleCapability.VAN;
  return DriverVehicleCapability.CAR;
}

const orderInclude = {
  company: { select: { id: true, companyName: true } },
  route: true,
  vehicleRequirement: {
    include: { vehicle: { select: { id: true, vehicleType: true } } },
  },
  contact: true,
  trip: {
    select: {
      id: true,
      code: true,
      status: true,
      driverId: true,
      driver: {
        select: {
          id: true,
          driverCode: true,
          status: true,
          user: { select: { fullName: true } },
        },
      },
    },
  },
} as const;

export async function assignActiveDriverToTargetOrder(
  prisma: PrismaClient = defaultPrisma,
): Promise<void> {
  const existingOrder = await prisma.order.findUnique({
    where: { code: TARGET_ORDER_CODE },
    include: orderInclude,
  });

  const order = existingOrder ?? await (async () => {
    const company = await prisma.company.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, companyName: true },
    });

    if (!company) {
      throw new Error(
        `Order ${TARGET_ORDER_CODE} does not exist and no active company was found to create it.`,
      );
    }

    const scheduledAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    return prisma.order.create({
      data: {
        code: TARGET_ORDER_CODE,
        companyId: company.id,
        source: OrderSource.B2B_PORTAL,
        status: OrderStatus.RECEIVED,
        tripType: 'AIRPORT_TRANSFER',
        notes: 'Seeded target order for active driver assignment.',
        route: {
          create: {
            scheduledAt,
            pickupAddress: 'Technopark Phase 1, Kazhakkoottam, Thiruvananthapuram',
            pickupLatitude: 8.5582,
            pickupLongitude: 76.8812,
            dropAddress: 'Trivandrum International Airport, Vallakkadavu',
            dropLatitude: 8.4821,
            dropLongitude: 76.9200,
            distanceKm: 14.8,
            etaMinutes: 35,
          },
        },
        vehicleRequirement: {
          create: {
            vehicleNeeded: 'CAR',
          },
        },
        contact: {
          create: {
            contactName: 'Operations Desk',
            contactPhone: '+919847000002',
          },
        },
      },
      include: orderInclude,
    });
  })();

  if (order.trip) {
    console.info(
      `Order ${order.code} already has trip ${order.trip.code} assigned to ${order.trip.driver.user.fullName} (${order.trip.driver.driverCode}).`,
    );
    return;
  }

  const scheduledAt = order.route?.scheduledAt ?? new Date();
  const unavailableDate = startOfUtcDay(scheduledAt);
  const requestedVehicleType =
    order.vehicleRequirement?.vehicle?.vehicleType ?? order.vehicleRequirement?.vehicleNeeded ?? 'CAR';
  const requiredCapability = mapVehicleCapability(requestedVehicleType);

  let candidates = await prisma.driver.findMany({
    where: {
      status: DriverStatus.ACTIVE,
      vehicleTypes: { has: requiredCapability },
    },
    include: {
      user: true,
      leaveRequests: {
        where: { forDate: unavailableDate, responseStatus: 'NO', requestStatus: 'APPROVED' },
        select: { id: true },
      },
      trips: {
        where: {
          status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] },
        },
        select: { id: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (candidates.length === 0) {
    candidates = await prisma.driver.findMany({
      where: { status: DriverStatus.ACTIVE },
      include: {
        user: true,
        leaveRequests: {
          where: { forDate: unavailableDate, responseStatus: 'NO', requestStatus: 'APPROVED' },
          select: { id: true },
        },
        trips: {
          where: {
            status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] },
          },
          select: { id: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  let selectedDriver = candidates.find(
    (driver) => driver.leaveRequests.length === 0 && driver.trips.length === 0,
  ) ?? candidates[0];

  if (!selectedDriver) {
    const fallback = await ensureDriverProfile(prisma, {
      driverCode: 'DRV-9002',
      fullName: 'Arun Krishnan',
      phone: '+919876543299',
      email: 'arun.krishnan@driver.hired.com',
      passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$seededpasswordhash',
      zone: 'SOUTH',
      vehicleTypes: [requiredCapability],
      fuelTypes: [DriverFuelCapability.FUEL],
      gearTypes: [DriverGearCapability.MANUAL, DriverGearCapability.AUTOMATIC],
      status: DriverStatus.ACTIVE,
    });

    selectedDriver = {
      ...fallback,
      leaveRequests: [],
      trips: [],
    };
  }

  const tripCodeInUse = await prisma.trip.findUnique({
    where: { code: TARGET_TRIP_CODE },
    select: { id: true },
  });
  const tripCode = tripCodeInUse
    ? `TRIP-261023-${Math.floor(1000 + Math.random() * 9000)}`
    : TARGET_TRIP_CODE;

  const pickupAddress = order.route?.pickupAddress ?? 'Technopark Phase 1, Thiruvananthapuram';
  const dropAddress = order.route?.dropAddress ?? 'Trivandrum International Airport';

  const result = await prisma.$transaction(async (tx) => {
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.ACCEPTED,
      },
    });

    const createdTrip = await tx.trip.create({
      data: {
        code: tripCode,
        orderId: order.id,
        driverId: selectedDriver.id,
        status: TripStatus.ASSIGNED,
        scheduledAt,
        company: order.company?.companyName ?? 'Direct Dispatch',
        notes: order.notes,
        route: {
          create: {
            pickupLatitude: order.route?.pickupLatitude ?? 8.5582,
            pickupLongitude: order.route?.pickupLongitude ?? 76.8812,
            destinationLatitude: order.route?.dropLatitude ?? 8.4821,
            destinationLongitude: order.route?.dropLongitude ?? 76.9200,
            pickupAddress,
            dropAddress,
            routeShortLabel: `${pickupAddress.slice(0, 30)} -> ${dropAddress.slice(0, 30)}`,
            vehicleNeeded: order.vehicleRequirement?.vehicleNeeded ?? requiredCapability,
            distanceKm: order.route?.distanceKm ?? 14.8,
            etaMinutes: order.route?.etaMinutes ?? 35,
          },
        },
        contact: {
          create: {
            contactName: order.contact?.contactName ?? 'Operations Desk',
            contactPhone: order.contact?.contactPhone ?? '+919847000002',
            contactCompanyLabel: order.company?.companyName ?? 'Corporate Client',
          },
        },
        execution: {
          create: {
            dropOtp: '261023',
          },
        },
      },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            status: true,
            user: { select: { fullName: true, phone: true } },
          },
        },
      },
    });

    return { updatedOrder, createdTrip };
  });

  console.info('Assigned active driver to order successfully:', {
    orderCode: result.updatedOrder.code,
    orderStatus: result.updatedOrder.status,
    tripCode: result.createdTrip.code,
    tripStatus: result.createdTrip.status,
    driverCode: result.createdTrip.driver.driverCode,
    driverName: result.createdTrip.driver.user.fullName,
    driverStatus: result.createdTrip.driver.status,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  assignActiveDriverToTargetOrder()
    .catch((error) => {
      console.error('Failed to assign active driver to target order:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await defaultPrisma.$disconnect();
    });
}
