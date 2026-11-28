import crypto from 'node:crypto';
import { Prisma, PrismaClient, TripPayoutStatus, TripStatus } from '@prisma/client';
import { NotFoundError } from '@shared/errors/app.error.js';
import { releaseReservedCredit, reserveCompanyCredit } from '@shared/credit/revolving-credit.helper.js';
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

export async function listCandidateDrivers(
  prisma: PrismaClient,
  filter?: { regionId?: string; regionIds?: string[] },
): Promise<DispatchCandidateDriverDto[]> {
  const regionFilter = filter?.regionId
    ? {
        OR: [
          { regionId: filter.regionId },
          { assignedRegions: { some: { regionId: filter.regionId } } },
        ],
      }
    : filter?.regionIds
      ? {
          OR: [
            { regionId: { in: filter.regionIds } },
            { assignedRegions: { some: { regionId: { in: filter.regionIds } } } },
          ],
        }
      : {};

  const drivers = await prisma.driver.findMany({
    where: {
      status: 'ACTIVE',
      ...regionFilter,
    },
    select: {
      ...driverUserSelect,
      driverType: true,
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
        select: { id: true, code: true, status: true, scheduledAt: true },
      },
    },
    orderBy: { user: { fullName: 'asc' } },
  });

  return drivers.map((driver) => {
    const flat = flattenDriverIdentity(driver)!;
    return {
      id: flat.id,
      driverCode: flat.driverCode,
      fullName: flat.fullName,
      phone: flat.phone,
      vehicleNumber: null,
      status: flat.status ?? '',
      driverType: driver.driverType ?? null,
      leaveRequests: driver.leaveRequests,
      activeTrips: driver.trips,
    };
  });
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

    const primaryVehicleLabel = flat.vehicleNeeded ?? '';
    const secondaryVehicleLabel = flat.secondaryVehicleNeeded ?? null;
    const primaryRegistration = flat.vehicle?.registrationNumber ?? null;
    const secondaryRegistration = flat.secondaryVehicle?.registrationNumber ?? null;
    const parentVehicleNeeded =
      order.category === 'VEHICLE_CHANGE'
        ? formatCombinedVehicleLabel(
            primaryVehicleLabel,
            secondaryVehicleLabel ?? primaryVehicleLabel,
          )
        : primaryVehicleLabel;
    const leg2Otp = String(crypto.randomInt(100000, 1000000));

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
            vehicleNeeded: parentVehicleNeeded,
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

    let createdLegs: VehicleChangeLegResult[] = [];
    if (order.category === 'VEHICLE_CHANGE') {
      createdLegs = await createVehicleChangeChildLegs(tx, {
        parentId: createdTrip.id,
        parentCode: createdTrip.code,
        driverId: input.driverId,
        entityType: order.entityType,
        otpRequired: order.otpRequired,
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
        primaryVehicleNeeded: primaryVehicleLabel,
        secondaryVehicleNeeded: secondaryVehicleLabel,
        primaryRegistration,
        secondaryRegistration,
        distanceKm: flat.distanceKm ?? 0,
        etaMinutes: flat.etaMinutes ?? 0,
        leg1Otp: input.deliveryOtp,
        leg2Otp,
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
    } else if (input.fareUpdate) {
      const fareData = {
        amount: input.fareUpdate.amount,
        fareConfirmedAt: input.fareUpdate.fareConfirmedAt,
        fareAdjustmentNote: input.fareUpdate.fareAdjustmentNote,
      };
      orderUpdateData.fare = { upsert: { create: fareData, update: fareData } };
      if (order.deliveryOtp !== input.deliveryOtp) {
        orderUpdateData.deliveryOtp = input.deliveryOtp;
      }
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

    if (input.fareUpdate?.companyId && input.fareUpdate.creditDelta !== 0) {
      if (input.fareUpdate.creditDelta > 0) {
        await reserveCompanyCredit(tx, input.fareUpdate.companyId, input.fareUpdate.creditDelta);
      } else {
        await releaseReservedCredit(tx, input.fareUpdate.companyId, Math.abs(input.fareUpdate.creditDelta));
      }
    }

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
        ...(createdLegs.length > 0
          ? {
              legs: createdLegs.map((leg) => ({
                id: leg.id,
                code: leg.code,
                legIndex: leg.legIndex,
                vehicleNeeded: leg.vehicleNeeded,
                pickupAddress: leg.pickupAddress,
                dropAddress: leg.dropAddress,
                otp: leg.otp,
              })),
            }
          : {}),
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

  const primaryVehicleNeeded = dto.vehicleName || dto.vehicleType || 'Car';
  const secondaryVehicleNeeded =
    dto.secondaryVehicleName || dto.secondaryVehicleType || null;
  const vehicleNumber = dto.vehicleNumber || driver.vehicleNumber || null;
  const notes = dto.billingReference ? `Billing: ${dto.billingReference}` : null;
  const entityType = dto.entityType ?? 'B2B';
  const category = dto.category ?? 'DELIVERY';
  const otpRequired = dto.otpRequired ?? true;
  const leg2Otp = String(crypto.randomInt(100000, 1000000));
  const parentVehicleNeeded =
    category === 'VEHICLE_CHANGE'
      ? formatCombinedVehicleLabel(primaryVehicleNeeded, secondaryVehicleNeeded ?? primaryVehicleNeeded)
      : primaryVehicleNeeded;

  return prisma.$transaction(async (tx) => {
    const createdTrip = await tx.trip.create({
      data: {
        code: tripCode,
        driverId: dto.driverId,
        status: TripStatus.ASSIGNED,
        entityType,
        category,
        b2cType: dto.b2cType ?? null,
        otpRequired,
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
            vehicleNeeded: parentVehicleNeeded,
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

    let createdLegs: VehicleChangeLegResult[] = [];
    if (category === 'VEHICLE_CHANGE') {
      createdLegs = await createVehicleChangeChildLegs(tx, {
        parentId: createdTrip.id,
        parentCode: createdTrip.code,
        driverId: dto.driverId,
        entityType,
        otpRequired,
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
        primaryVehicleNeeded,
        secondaryVehicleNeeded,
        primaryRegistration: dto.vehicleNumber ?? null,
        secondaryRegistration: dto.secondaryVehicleNumber ?? null,
        distanceKm,
        etaMinutes,
        leg1Otp: dropOtp,
        leg2Otp,
      });
    }

    return {
      id: createdTrip.id,
      code: createdTrip.code,
      status: 'ASSIGNED' as const,
      orderId: null,
      orderCode: null,
      isBackdated: createdTrip.isBackdated,
      backdatedStatus: createdTrip.isBackdated
        ? (createdTrip.backdatedApprovedById ? 'APPROVED' as const : 'PENDING' as const)
        : undefined,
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
        vehicleNeeded: parentVehicleNeeded,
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
      ...(createdLegs.length > 0
        ? {
            legs: createdLegs.map((leg) => ({
              id: leg.id,
              code: leg.code,
              legIndex: leg.legIndex,
              vehicleNeeded: leg.vehicleNeeded,
              pickupAddress: leg.pickupAddress,
              dropAddress: leg.dropAddress,
              otp: leg.otp,
            })),
          }
        : {}),
      createdAt: createdTrip.createdAt.toISOString(),
      updatedAt: createdTrip.updatedAt.toISOString(),
    };
  });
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
  otpRequired: boolean;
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
  primaryVehicleNeeded: string;
  secondaryVehicleNeeded?: string | null;
  primaryRegistration?: string | null;
  secondaryRegistration?: string | null;
  distanceKm: number;
  etaMinutes: number;
  leg1Otp: string;
  leg2Otp: string;
}

interface VehicleChangeLegResult {
  id: string;
  code: string;
  legIndex: number;
  vehicleNeeded: string;
  pickupAddress: string;
  dropAddress: string;
  otp: string;
}

function formatLegVehicleLabel(
  base: string,
  registration: string | null | undefined,
  fallbackIndex: 1 | 2,
  useLegacyFallback: boolean,
): string {
  const trimmedBase = (base || 'Vehicle').trim() || 'Vehicle';
  if (registration?.trim()) {
    return `${trimmedBase} · ${registration.trim()}`.slice(0, 100);
  }
  if (useLegacyFallback) {
    return `${trimmedBase} (Vehicle ${fallbackIndex})`.slice(0, 100);
  }
  return trimmedBase.slice(0, 100);
}

function formatCombinedVehicleLabel(primary: string, secondary: string): string {
  const left = (primary || 'Vehicle').trim() || 'Vehicle';
  const right = (secondary || 'Vehicle').trim() || 'Vehicle';
  return `${left} ⇄ ${right}`.slice(0, 100);
}

/** Creates Leg 1 (outbound) + Leg 2 (return) under a Vehicle Change parent. */
async function createVehicleChangeChildLegs(
  tx: TxClient,
  input: VehicleChangeLegsInput,
): Promise<VehicleChangeLegResult[]> {
  const halfDistance = Number((input.distanceKm / 2).toFixed(2));
  const halfEta = Math.max(1, Math.round(input.etaMinutes / 2));

  const legacySecondaryMissing = !input.secondaryVehicleNeeded?.trim();
  const leg1VehicleNeeded = formatLegVehicleLabel(
    input.primaryVehicleNeeded,
    input.primaryRegistration,
    1,
    legacySecondaryMissing,
  );
  const leg2VehicleNeeded = formatLegVehicleLabel(
    input.secondaryVehicleNeeded ?? input.primaryVehicleNeeded,
    input.secondaryRegistration,
    2,
    legacySecondaryMissing,
  );

  const legs = [
    {
      legIndex: 1 as const,
      code: `${input.parentCode}-L1`,
      otp: input.leg1Otp,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      destinationLatitude: input.destinationLatitude,
      destinationLongitude: input.destinationLongitude,
      pickupAddress: input.pickupAddress,
      dropAddress: input.dropAddress,
      routeShortLabel: `${input.pickupAddress.slice(0, 24)} → ${input.dropAddress.slice(0, 24)} (V1)`,
      vehicleNeeded: leg1VehicleNeeded,
    },
    {
      legIndex: 2 as const,
      code: `${input.parentCode}-L2`,
      otp: input.leg2Otp,
      pickupLatitude: input.destinationLatitude,
      pickupLongitude: input.destinationLongitude,
      destinationLatitude: input.pickupLatitude,
      destinationLongitude: input.pickupLongitude,
      pickupAddress: input.dropAddress,
      dropAddress: input.pickupAddress,
      routeShortLabel: `${input.dropAddress.slice(0, 24)} → ${input.pickupAddress.slice(0, 24)} (V2)`,
      vehicleNeeded: leg2VehicleNeeded,
    },
  ];

  const created: VehicleChangeLegResult[] = [];
  for (const leg of legs) {
    const createdLeg = await tx.trip.create({
      data: {
        code: leg.code,
        orderId: null,
        driverId: input.driverId,
        status: TripStatus.ASSIGNED,
        entityType: input.entityType,
        category: 'VEHICLE_CHANGE',
        otpRequired: input.otpRequired,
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
    created.push({
      id: createdLeg.id,
      code: createdLeg.code,
      legIndex: leg.legIndex,
      vehicleNeeded: leg.vehicleNeeded,
      pickupAddress: leg.pickupAddress,
      dropAddress: leg.dropAddress,
      otp: leg.otp,
    });
  }
  return created;
}
