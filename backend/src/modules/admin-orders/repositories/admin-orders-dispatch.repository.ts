import crypto from 'node:crypto';
import { Prisma, PrismaClient, TripPayoutStatus, TripStatus } from '@prisma/client';
import { NotFoundError } from '@shared/errors/app.error.js';
import {
  AdminTripEntity,
  CreateDirectTripDto,
  CreateTripFromOrderRepoInput,
  DirectTripResponseDto,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  OrderStatus,
  ReassignedTripDriverDto,
  ReassignTripRepoInput,
} from '../types/admin-orders.types.js';
import {
  orderDomainInclude,
  toOrderDomain,
  toPrismaOrderStatus,
  toTripDomain,
} from './admin-orders-analytics.repository.js';
import {
  driverUserSelect,
  flattenDriverIdentity,
  flattenOrderChildren,
  orderChildrenInclude,
} from './order-nested.helpers.js';

export async function findDriverForDispatch(
  prisma: PrismaClient,
  driverId: string,
): Promise<DispatchCandidateDriverDto | null> {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    select: {
      ...driverUserSelect,
      leaveRequests: {
        select: {
          id: true,
          forDate: true,
          responseStatus: true,
          requestStatus: true,
        },
      },
      trips: {
        where: { status: { in: ['ASSIGNED', 'ONGOING'] } },
        select: { id: true, status: true, scheduledAt: true },
      },
    },
  });

  if (!driver) return null;

  const flat = flattenDriverIdentity(driver)!;
  return {
    id: flat.id,
    driverCode: flat.driverCode,
    fullName: flat.fullName,
    phone: flat.phone,
    vehicleNumber: null,
    status: flat.status ?? '',
    leaveRequests: driver.leaveRequests,
    activeTrips: driver.trips,
  };
}

export async function atomicDispatchOrder(
  prisma: PrismaClient,
  orderId: string,
  input: CreateTripFromOrderRepoInput,
): Promise<DispatchedOrderResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        ...orderChildrenInclude,
        company: { select: { companyName: true } },
      },
    });

    const flat = flattenOrderChildren(order);
    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

    let tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    let attempts = 0;
    while (await tx.trip.findUnique({ where: { code: tripCode } })) {
      attempts++;
      if (attempts >= 5) {
        throw new Error('Failed to generate a unique trip code after maximum attempts');
      }
      tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    }

    const companyLabel = order.company?.companyName ?? 'B2B Client';
    const routeShortLabel =
      input.routeShortLabel ??
      (flat.pickupAddress && flat.dropAddress
        ? `${flat.pickupAddress.slice(0, 30)} → ${flat.dropAddress.slice(0, 30)}`
        : 'Freight Haul');

    const createdTrip = await tx.trip.create({
      data: {
        code: tripCode,
        orderId: order.id,
        driverId: input.driverId,
        status: TripStatus.ASSIGNED,
        entityType: order.entityType,
        category: order.category,
        b2cType: order.b2cType,
        otpRequired: order.otpRequired,
        customChecklistConfig: order.customChecklistConfig ?? Prisma.DbNull,
        scheduledAt: input.scheduledAt,
        company: companyLabel,
        notes: order.notes,
        route: {
          create: {
            pickupLatitude: flat.pickupLatitude ?? 0,
            pickupLongitude: flat.pickupLongitude ?? 0,
            destinationLatitude: flat.dropLatitude ?? 0,
            destinationLongitude: flat.dropLongitude ?? 0,
            pickupAddress: flat.pickupAddress ?? '',
            dropAddress: flat.dropAddress ?? '',
            routeShortLabel,
            vehicleNeeded: flat.vehicleNeeded ?? '',
            distanceKm: flat.distanceKm ?? 0,
            etaMinutes: flat.etaMinutes ?? 0,
          },
        },
        contact: {
          create: {
            contactName: flat.contactName ?? '',
            contactPhone: flat.contactPhone ?? '',
            contactCompanyLabel: companyLabel,
          },
        },
        execution: {
          create: {
            dropOtp: input.deliveryOtp,
            yardReceiverOtp: order.category === 'RETURN' ? (order.yardReceiverOtp ?? input.deliveryOtp) : null,
            b2cLinkOtp: order.entityType === 'B2C' ? (order.b2cLinkOtp ?? input.deliveryOtp) : null,
          },
        },
      },
    });

    if (order.category === 'VEHICLE_CHANGE') {
      await createVehicleChangeChildLegs(tx, {
        parentId: createdTrip.id,
        parentCode: createdTrip.code,
        driverId: input.driverId,
        entityType: order.entityType,
        scheduledAt: input.scheduledAt,
        company: companyLabel,
        notes: order.notes,
        contactName: flat.contactName ?? '',
        contactPhone: flat.contactPhone ?? '',
        pickupLatitude: flat.pickupLatitude ?? 0,
        pickupLongitude: flat.pickupLongitude ?? 0,
        destinationLatitude: flat.dropLatitude ?? 0,
        destinationLongitude: flat.dropLongitude ?? 0,
        pickupAddress: flat.pickupAddress ?? '',
        dropAddress: flat.dropAddress ?? '',
        vehicleNeeded: flat.vehicleNeeded ?? '',
        distanceKm: flat.distanceKm ?? 0,
        etaMinutes: flat.etaMinutes ?? 0,
        leg1Otp: input.deliveryOtp,
        leg2Otp: String(crypto.randomInt(100000, 1000000)),
      });
    }

    const orderUpdateData: Prisma.OrderUpdateInput = {
      status: toPrismaOrderStatus(OrderStatus.ASSIGNED),
    };

    if (input.acceptance) {
      const fareData = {
        amount: input.acceptance.amount,
        fareConfirmedAt: input.acceptance.fareConfirmedAt,
        fareAdjustmentNote: input.acceptance.fareAdjustmentNote,
      };
      orderUpdateData.deliveryOtp = input.deliveryOtp;
      orderUpdateData.fare = { upsert: { create: fareData, update: fareData } };
    } else if (order.deliveryOtp !== input.deliveryOtp) {
      orderUpdateData.deliveryOtp = input.deliveryOtp;
    }

    if (input.updateOrderScheduledAt) {
      orderUpdateData.route = {
        upsert: {
          create: {
            scheduledAt: input.scheduledAt,
            pickupAddress: flat.pickupAddress,
            pickupLatitude: flat.pickupLatitude,
            pickupLongitude: flat.pickupLongitude,
            dropAddress: flat.dropAddress,
            dropLatitude: flat.dropLatitude,
            dropLongitude: flat.dropLongitude,
            distanceKm: flat.distanceKm,
            etaMinutes: flat.etaMinutes,
          },
          update: { scheduledAt: input.scheduledAt },
        },
      };
    }

    const finalOrder = await tx.order.update({
      where: { id: orderId },
      data: orderUpdateData,
      include: orderDomainInclude,
    });

    return {
      order: toOrderDomain(finalOrder),
      trip: {
        id: createdTrip.id,
        code: createdTrip.code,
        status: createdTrip.status,
        driverId: createdTrip.driverId,
        driverName: input.driverName,
        driverPhone: input.driverPhone,
        vehicleNumber: input.vehicleNumber,
        scheduledAt: createdTrip.scheduledAt.toISOString(),
        dropOtp: input.deliveryOtp,
      },
    };
  });
}

export async function createDirectTrip(
  prisma: PrismaClient,
  dto: CreateDirectTripDto,
  driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
  dropOtp: string,
  distanceKm: number,
  etaMinutes: number,
): Promise<DirectTripResponseDto> {
  const scheduledAt = dto.scheduledDatetime instanceof Date ? dto.scheduledDatetime : new Date(dto.scheduledDatetime);
  const dateStr = scheduledAt.toISOString().slice(0, 10).replace(/-/g, '');

  let tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
  let attempts = 0;
  while (await prisma.trip.findUnique({ where: { code: tripCode } })) {
    attempts++;
    if (attempts >= 5) {
      throw new Error('Failed to generate a unique trip code after maximum attempts');
    }
    tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
  }

  const tripAmount = Number(dto.tripAmount ?? 0);
  const driverSplitPercent = Number(dto.driverSplitPercent ?? 70);
  const companySplitPercent = 100 - driverSplitPercent;
  const driverShareAmount = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2));
  const companyShareAmount = Number((tripAmount - driverShareAmount).toFixed(2));

  const routeShortLabel =
    dto.pickupAddress && dto.dropAddress
      ? `${dto.pickupAddress.slice(0, 30)} → ${dto.dropAddress.slice(0, 30)}`
      : 'Direct Haul';

  const vehicleNeeded = dto.vehicleName || dto.vehicleType || 'Car';
  const vehicleNumber = dto.vehicleNumber || driver.vehicleNumber || null;
  const notes = dto.billingReference ? `Billing: ${dto.billingReference}` : null;
  const entityType = dto.entityType ?? 'B2B';
  const category = dto.category ?? 'DELIVERY';

  const createdTrip = await prisma.trip.create({
    data: {
      code: tripCode,
      driverId: dto.driverId,
      status: TripStatus.ASSIGNED,
      entityType,
      category,
      b2cType: dto.b2cType ?? null,
      otpRequired: dto.otpRequired ?? true,
      customChecklistConfig: dto.customChecklistConfig
        ? (dto.customChecklistConfig as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
      scheduledAt,
      isBackdated: dto.isBackdated ?? false,
      manualEvidence: dto.manualEvidence ?? false,
      creatorAdminId: dto.creatorAdminId ?? null,
      company: dto.clientName,
      notes,
      route: {
        create: {
          pickupLatitude: dto.pickupLatitude,
          pickupLongitude: dto.pickupLongitude,
          destinationLatitude: dto.dropLatitude,
          destinationLongitude: dto.dropLongitude,
          pickupAddress: dto.pickupAddress,
          dropAddress: dto.dropAddress,
          routeShortLabel,
          vehicleNeeded,
          distanceKm,
          etaMinutes,
        },
      },
      contact: {
        create: {
          contactName: dto.contactPersonName,
          contactPhone: dto.contactPersonPhone,
          contactCompanyLabel: dto.clientName,
        },
      },
      execution: {
        create: {
          dropOtp,
          yardReceiverOtp: category === 'RETURN' ? dropOtp : null,
          b2cLinkOtp: entityType === 'B2C' ? dropOtp : null,
        },
      },
      commercial: {
        create: {
          tripAmount,
          driverSplitPercent,
          companySplitPercent,
          companyShareAmount,
          walletCreditAmount: driverShareAmount,
          payoutStatus: TripPayoutStatus.NONE,
        },
      },
    },
  });

  if (category === 'VEHICLE_CHANGE') {
    await createVehicleChangeChildLegs(prisma, {
      parentId: createdTrip.id,
      parentCode: createdTrip.code,
      driverId: dto.driverId,
      entityType,
      scheduledAt,
      company: dto.clientName,
      notes,
      contactName: dto.contactPersonName,
      contactPhone: dto.contactPersonPhone,
      pickupLatitude: dto.pickupLatitude,
      pickupLongitude: dto.pickupLongitude,
      destinationLatitude: dto.dropLatitude,
      destinationLongitude: dto.dropLongitude,
      pickupAddress: dto.pickupAddress,
      dropAddress: dto.dropAddress,
      vehicleNeeded,
      distanceKm,
      etaMinutes,
      leg1Otp: dropOtp,
      leg2Otp: String(crypto.randomInt(100000, 1000000)),
    });
  }

  return {
    id: createdTrip.id,
    code: createdTrip.code,
    status: 'ASSIGNED',
    orderId: null,
    orderCode: null,
    isBackdated: createdTrip.isBackdated,
    backdatedStatus: createdTrip.isBackdated ? (createdTrip.backdatedApprovedById ? 'APPROVED' : 'PENDING') : undefined,
    company: {
      id: dto.companyId ?? null,
      name: dto.clientName,
      contactPerson: dto.contactPersonName,
      contactPhone: dto.contactPersonPhone,
    },
    driver: {
      id: driver.id,
      name: driver.fullName,
      phone: driver.phone,
    },
    vehicle: {
      model: dto.vehicleName ?? null,
      registrationNumber: vehicleNumber,
      transmission: dto.transmission ?? null,
      vehicleNeeded,
    },
    route: {
      pickupAddress: dto.pickupAddress,
      dropAddress: dto.dropAddress,
      pickupCoordinates: { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      destinationCoordinates: { latitude: dto.dropLatitude, longitude: dto.dropLongitude },
      distanceKm,
      etaMinutes,
    },
    timing: {
      scheduledAt: scheduledAt.toISOString(),
      startedAt: null,
      completedAt: null,
    },
    commercial: {
      tripAmount,
      driverSplitPercent,
      companySplitPercent,
      driverShareAmount,
      companyShareAmount,
    },
    dropOtp,
    billingReference: dto.billingReference ?? null,
    notes,
    createdAt: createdTrip.createdAt.toISOString(),
    updatedAt: createdTrip.updatedAt.toISOString(),
  };
}

export async function findTripById(prisma: PrismaClient, tripId: string): Promise<AdminTripEntity | null> {
  if (tripId === 'trp-current') {
    const trip = await prisma.trip.findFirst({
      where: { status: 'ASSIGNED' },
      orderBy: { updatedAt: 'desc' },
      include: { closure: true },
    });
    return trip ? toTripDomain(trip) : null;
  }

  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: { closure: true },
  });
  return trip ? toTripDomain(trip) : null;
}

export async function reassignTripDriver(
  prisma: PrismaClient,
  tripId: string,
  input: ReassignTripRepoInput,
): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }> {
  let targetTripId = tripId;
  if (tripId === 'trp-current') {
    const latest = await prisma.trip.findFirst({
      where: { status: 'ASSIGNED' },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });
    if (!latest) {
      throw new NotFoundError('No current assigned trip found to reassign');
    }
    targetTripId = latest.id;
  }

  const existing = await prisma.trip.findUniqueOrThrow({
    where: { id: targetTripId },
    select: { notes: true },
  });

  const combinedNotes = existing.notes
    ? `${existing.notes}\n${input.auditNote}`
    : input.auditNote;

  const updated = await prisma.trip.update({
    where: { id: targetTripId },
    data: {
      driverId: input.newDriverId,
      notes: combinedNotes,
    },
    include: {
      closure: true,
      driver: { select: driverUserSelect },
    },
  });

  // Keep Vehicle Change child legs on the same driver as the parent.
  await prisma.trip.updateMany({
    where: { parentTripId: targetTripId },
    data: { driverId: input.newDriverId },
  });

  const driverFlat = flattenDriverIdentity(updated.driver)!;

  await prisma.concern.updateMany({
    where: {
      tripId: targetTripId,
      status: { in: ['PENDING_REVIEW', 'APPROVED'] },
    },
    data: {
      status: 'CLOSED_BY_ADMIN',
      remark: `Relief driver reassigned: ${driverFlat.fullName} (${driverFlat.driverCode}). Reason: ${input.auditNote}`,
    },
  });

  return {
    trip: toTripDomain(updated),
    newDriver: {
      id: driverFlat.id,
      driverCode: driverFlat.driverCode,
      fullName: driverFlat.fullName,
      phone: driverFlat.phone,
      vehicleNumber: null,
    },
  };
}

type TxClient = Prisma.TransactionClient | PrismaClient;

interface VehicleChangeLegsInput {
  parentId: string;
  parentCode: string;
  driverId: string;
  entityType: 'B2B' | 'B2C';
  scheduledAt: Date;
  company: string;
  notes: string | null;
  contactName: string;
  contactPhone: string;
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  pickupAddress: string;
  dropAddress: string;
  vehicleNeeded: string;
  distanceKm: number;
  etaMinutes: number;
  leg1Otp: string;
  leg2Otp: string;
}

/** Creates Leg 1 (outbound) + Leg 2 (return) under a Vehicle Change parent. */
async function createVehicleChangeChildLegs(tx: TxClient, input: VehicleChangeLegsInput): Promise<void> {
  const halfDistance = Number((input.distanceKm / 2).toFixed(2));
  const halfEta = Math.max(1, Math.round(input.etaMinutes / 2));

  const legs = [
    {
      legIndex: 1,
      code: `${input.parentCode}-L1`,
      otp: input.leg1Otp,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      routeShortLabel: `${input.pickupAddress.slice(0, 24)} → ${input.dropAddress.slice(0, 24)} (V1)`,
      vehicleNeeded: `${input.vehicleNeeded} (Vehicle 1)`.slice(0, 100),
    },
    {
      legIndex: 2,
      code: `${input.parentCode}-L2`,
      otp: input.leg2Otp,
      pickupLatitude: input.destinationLatitude,
      pickupLongitude: input.destinationLongitude,
      destinationLatitude: input.pickupLatitude,
      destinationLongitude: input.pickupLongitude,
      pickupAddress: input.dropAddress,
      dropAddress: input.pickupAddress,
      routeShortLabel: `${input.dropAddress.slice(0, 24)} → ${input.pickupAddress.slice(0, 24)} (V2)`,
      vehicleNeeded: `${input.vehicleNeeded} (Vehicle 2)`.slice(0, 100),
    },
  ];

  for (const leg of legs) {
    await tx.trip.create({
      data: {
        code: leg.code,
        orderId: null,
        driverId: input.driverId,
        status: TripStatus.ASSIGNED,
        entityType: input.entityType,
        category: 'VEHICLE_CHANGE',
        otpRequired: true,
        parentTripId: input.parentId,
        legIndex: leg.legIndex,
        scheduledAt: input.scheduledAt,
        company: input.company,
        notes: input.notes,
        route: {
          create: {
            pickupLatitude: leg.pickupLatitude,
            pickupLongitude: leg.pickupLongitude,
            destinationLatitude: leg.destinationLatitude,
            destinationLongitude: leg.destinationLongitude,
            pickupAddress: leg.pickupAddress,
            dropAddress: leg.dropAddress,
            routeShortLabel: leg.routeShortLabel,
            vehicleNeeded: leg.vehicleNeeded,
            distanceKm: halfDistance,
            etaMinutes: halfEta,
          },
        },
        contact: {
          create: {
            contactName: input.contactName,
            contactPhone: input.contactPhone,
            contactCompanyLabel: input.company,
          },
        },
        execution: {
          create: {
            dropOtp: leg.otp,
          },
        },
      },
    });
  }
}
