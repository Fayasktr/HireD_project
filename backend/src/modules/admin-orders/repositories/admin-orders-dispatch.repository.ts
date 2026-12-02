import crypto from 'node:crypto';
import { Prisma, PrismaClient, TripPayoutStatus, TripStatus } from '@prisma/client';
import { calculateChartPayout } from '@shared/payout/driver-chart-payout.calculator';
import { ConflictError, NotFoundError } from '@shared/errors/app.error';
import { lockOutsourcedTrip } from '@shared/payout/outsourced-share.repository';
import { assertDriverTripSchedule } from '@shared/repositories/driver-trip-schedule.repository';
import { ACTIVE_TRIP_STATUSES } from '@shared/utils/dashboard-trip-delay.util';
import { releaseReservedCredit, reserveCompanyCredit } from '@shared/credit/revolving-credit.helper';
import { buildRouteShortLabel, extractShortPlaceName } from '@shared/location/short-place-name.util';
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
} from '../types/admin-orders.types';
import {
  orderDomainInclude,
  toOrderDomain,
  toPrismaOrderStatus,
  toTripDomain,
} from './admin-orders-analytics.repository';
import {
  driverUserSelect,
  flattenDriverIdentity,
  flattenOrderChildren,
  orderChildrenInclude,
} from './order-nested.helpers';

const dispatchLeaveSelect = {
  id: true,
  forDate: true,
  responseStatus: true,
  requestStatus: true,
} satisfies Prisma.LeaveRequestSelect;

export async function findDriverForDispatch(
  prisma: PrismaClient,
  driverId: string,
  forDate?: Date,
): Promise<DispatchCandidateDriverDto | null> {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    select: {
      ...driverUserSelect,
      regionId: true,
      assignedRegions: { select: { regionId: true } },
      leaveRequests: forDate ? { where: { forDate }, select: dispatchLeaveSelect } : false,
      trips: {
        where: { status: { in: ACTIVE_TRIP_STATUSES } },
        select: {
          id: true, status: true, scheduledAt: true,
          execution: { select: { startedAt: true } },
          route: { select: { etaMinutes: true, destinationLatitude: true, destinationLongitude: true } },
        },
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
    regionIds: [...(driver.regionId ? [driver.regionId] : []), ...(driver.assignedRegions ?? []).map(({ regionId }) => regionId)],
    leaveRequests: driver.leaveRequests ?? [],
    activeTrips: driver.trips,
  };
}

export async function listCandidateDrivers(
  prisma: PrismaClient,
  filter: { forDate: Date; regionId?: string; regionIds?: string[] },
): Promise<DispatchCandidateDriverDto[]> {
  const regionFilter = filter.regionId
    ? {
        OR: [
          { regionId: filter.regionId },
          { assignedRegions: { some: { regionId: filter.regionId } } },
        ],
      }
    : filter.regionIds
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
        where: { forDate: filter.forDate },
        select: dispatchLeaveSelect,
      },
      trips: {
        where: { status: { in: ACTIVE_TRIP_STATUSES } },
        select: {
          id: true, code: true, status: true, scheduledAt: true,
          execution: { select: { startedAt: true } },
          route: { select: { etaMinutes: true, destinationLatitude: true, destinationLongitude: true } },
        },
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
    const pickupShortName =
      order.route?.pickupShortName ?? extractShortPlaceName(flat.pickupAddress) ?? null;
    const dropShortName =
      order.route?.dropShortName ?? extractShortPlaceName(flat.dropAddress) ?? null;
    const routeShortLabel =
      input.routeShortLabel ??
      buildRouteShortLabel(flat.pickupAddress, flat.dropAddress, pickupShortName, dropShortName) ??
      'Freight Haul';

    const confirmedTripAmount =
      input.acceptance?.amount ?? input.fareUpdate?.amount ?? flat.amount ?? null;
    let driverWalletCredit: Prisma.Decimal | null = null;
    let appliedDriverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED' | null = null;

    if (confirmedTripAmount !== null) {
      const [driverRecord, activeChart] = await Promise.all([
        tx.driver.findUnique({ where: { id: input.driverId }, select: { driverType: true } }),
        tx.driverPayoutChart.findFirst({
          where: { isActive: true, effectiveFrom: { lte: input.scheduledAt } },
          include: { bands: true },
          orderBy: { effectiveFrom: 'desc' },
        }),
      ]);
      appliedDriverType = driverRecord?.driverType ?? null;
      if (
        activeChart &&
        (driverRecord?.driverType === 'SALARIED' || driverRecord?.driverType === 'COMMISSION')
      ) {
        const calc = calculateChartPayout({
          driverType: driverRecord.driverType,
          distanceKm: flat.distanceKm ?? 0,
          startedAt: input.scheduledAt,
          bands: activeChart.bands,
          salaryPayoutPercent:
            (activeChart as { salaryPayoutPercent?: Prisma.Decimal | number | null })
              .salaryPayoutPercent ?? null,
        });
        driverWalletCredit = calc?.calculatedAmount ?? null;
      }
    }

    const plannedStart = flat.scheduledStartAt ?? flat.scheduledAt;
    const scheduledEndAt = plannedStart && flat.scheduledEndAt && flat.scheduledEndAt > plannedStart
      ? new Date(input.scheduledAt.getTime() + flat.scheduledEndAt.getTime() - plannedStart.getTime())
      : null;
    await assertDriverTripSchedule(tx, input.driverId, {
      start: input.scheduledAt,
      end: scheduledEndAt,
      etaMinutes: flat.etaMinutes,
    });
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
        scheduledEndAt,
        pickupRegionId: order.pickupRegionId ?? null,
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
            pickupShortName,
            dropShortName,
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
        ...(confirmedTripAmount !== null
          ? {
              commercial: {
                create: {
                  tripAmount: confirmedTripAmount,
                  walletCreditAmount: driverWalletCredit,
                  appliedDriverType,
                  payoutStatus: TripPayoutStatus.NONE,
                },
              },
            }
          : {}),
      },
    });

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

  const pickupShortName = extractShortPlaceName(dto.pickupAddress) ?? null;
  const dropShortName = extractShortPlaceName(dto.dropAddress) ?? null;
  const routeShortLabel =
    buildRouteShortLabel(dto.pickupAddress, dto.dropAddress, pickupShortName, dropShortName) ??
    'Direct Haul';

  const vehicleNeeded = dto.vehicleName || dto.vehicleType || 'Car';
  const vehicleNumber = dto.vehicleNumber || driver.vehicleNumber || null;
  const notes = dto.billingReference ? `Billing: ${dto.billingReference}` : null;
  const entityType = dto.entityType ?? 'B2B';
  const category = dto.category ?? 'DELIVERY';

  const tripInput: Prisma.TripCreateArgs = {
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
      pickupRegionId: dto.pickupRegionId ?? null,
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
          pickupShortName,
          dropShortName,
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
  };
  const createdTrip = await prisma.$transaction(async (tx) => {
    await assertDriverTripSchedule(tx, dto.driverId, { start: scheduledAt, etaMinutes });
    return tx.trip.create(tripInput);
  });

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
      include: { closure: true, route: { select: { pickupLatitude: true, pickupLongitude: true } }, order: { select: { companyId: true } } },
    });
    return trip ? toTripDomain(trip) : null;
  }

  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: { closure: true, route: { select: { pickupLatitude: true, pickupLongitude: true } }, order: { select: { companyId: true } } },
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

  const { updated, driverFlat } = await prisma.$transaction(async (tx) => {
    await lockOutsourcedTrip(tx, targetTripId);
    const existing = await tx.trip.findUniqueOrThrow({
      where: { id: targetTripId },
      select: {
        notes: true,
        status: true,
        driverId: true,
        scheduledAt: true,
        scheduledStartAt: true,
        scheduledEndAt: true,
        route: { select: { etaMinutes: true } },
        payoutSnapshot: { select: { driverType: true } },
        commercial: { select: { payoutStatus: true, payoutCreditedAt: true, payoutBatchId: true } },
      },
    });
    if (existing.status !== 'ASSIGNED' || existing.driverId === input.newDriverId) {
      throw new ConflictError('This trip is no longer eligible for that driver assignment.');
    }
    await assertDriverTripSchedule(tx, input.newDriverId, {
      start: existing.scheduledStartAt ?? existing.scheduledAt,
      end: existing.scheduledEndAt,
      etaMinutes: existing.route?.etaMinutes,
    }, targetTripId);

    if (existing.payoutSnapshot?.driverType === 'OUTSOURCED') {
      const { commercial } = existing;
      if (commercial?.payoutCreditedAt || commercial?.payoutBatchId || commercial?.payoutStatus === 'CREDITED') {
        throw new ConflictError('A driver cannot be reassigned after their payout has been credited.');
      }
      await tx.approvalRequest.updateMany({
        where: { targetType: 'TRIP', targetId: targetTripId, requestType: 'OUTSOURCED_PAYOUT', status: 'PENDING' },
        data: { status: 'REJECTED', rejectionReason: 'Driver was reassigned', reviewedAt: new Date() },
      });
      await tx.tripPayoutSnapshot.delete({ where: { tripId: targetTripId } });
      await tx.tripCommercial.updateMany({
        where: { tripId: targetTripId, appliedDriverType: 'OUTSOURCED', payoutCreditedAt: null },
        data: { walletCreditAmount: null, appliedDriverType: null },
      });
    }

    const updated = await tx.trip.update({
      where: { id: targetTripId },
      data: {
        driverId: input.newDriverId,
        notes: existing.notes ? `${existing.notes}\n${input.auditNote}` : input.auditNote,
      },
      include: { closure: true, driver: { select: driverUserSelect } },
    });

    const driverFlat = flattenDriverIdentity(updated.driver)!;
    await tx.concern.updateMany({
      where: { tripId: targetTripId, status: { in: ['PENDING_REVIEW', 'APPROVED'] } },
      data: {
        status: 'CLOSED_BY_ADMIN',
        remark: `Relief driver reassigned: ${driverFlat.fullName} (${driverFlat.driverCode}). Reason: ${input.auditNote}`,
      },
    });
    return { updated, driverFlat };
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
