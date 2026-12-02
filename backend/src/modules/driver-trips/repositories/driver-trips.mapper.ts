import { Prisma } from '@prisma/client';
import { tripOtpRecipient } from './trip-otp-email.repository.js';
import {
  B2cTripType,
  ClosureEvidenceDto,
  CustomChecklistConfigItem,
  CustomChecklistItemDto,
  DriverConcern,
  TripCategory,
  TripEntityType,
  TripHistoryQuery,
  TripPayoutHoldStatus,
} from '../types/driver-trips.types.js';
import type {
  CloseOngoingTripInput,
  HistoryTripDetailsRecord,
  HistoryTripRecord,
  StartAssignedTripInput,
  TripRecord,
} from '../types/driver-trips.record.types.js';

export const ACTIVE_TRIP_INCLUDE = {
  route: true,
  contact: true,
  execution: true,
  closure: true,
  commercial: true,
  _count: { select: { expenses: true } },
  b2cDetail: { select: { customerEmail: true } },
  otpEmail: { select: { status: true, expiresAt: true } },
  order: {
    select: { workType: true, pickupRegionId: true, contact: { select: { contactEmail: true } } },
  },

  concerns: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
};

export const HISTORY_CONCERN_STATUSES = ['APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN'] as const;

export const HISTORY_TRIP_INCLUDE = {
  route: true,
  execution: true,
  closure: true,
  commercial: true,
  concerns: {
    where: { status: { in: [...HISTORY_CONCERN_STATUSES] } },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
};

export const HISTORY_DETAILS_INCLUDE = {
  ...HISTORY_TRIP_INCLUDE,
  expenses: { orderBy: { createdAt: 'asc' as const } },
};

export function buildStartExecutionData(input: StartAssignedTripInput) {
  return {
    startSelfiePath: input.selfiePath ?? null,
    startOdometerReading: input.startOdometerReading,
    startOdometerPhotoPath: input.startOdometerPhotoPath,
    vehiclePhotos: input.vehiclePhotos ? (input.vehiclePhotos as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    secondaryVehiclePhotos: input.secondaryVehiclePhotos
      ? (input.secondaryVehiclePhotos as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
    handoverChecklist: input.handoverChecklist
      ? (input.handoverChecklist as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
    customChecklistItems: input.customChecklistItems
      ? (input.customChecklistItems as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
    startLatitude: input.location?.latitude ?? null,
    startLongitude: input.location?.longitude ?? null,
    startedAt: input.startedAt,
  };
}

export function buildCloseExecutionUpdateData(input: CloseOngoingTripInput) {
  return {
    endOdometerReading: input.endOdometerReading,
    endOdometerPhotoPath: input.endOdometerPhotoPath,
    closeVehiclePhotos: input.closeVehiclePhotos
      ? (input.closeVehiclePhotos as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
    odometerDistanceKm: input.odometerDistanceKm,
    gpsDistanceKm: input.gpsDistanceKm,
    discrepancyPercent: input.discrepancyPercent,
    gpsSignalPoor: input.gpsSignalPoor,
    driverExplanation: input.driverExplanation,
    endLatitude: input.location?.latitude ?? null,
    endLongitude: input.location?.longitude ?? null,
    completedAt: input.completedAt,
    endedAt: input.completedAt,
  };
}

export function closureEvidenceJson(evidence: ClosureEvidenceDto): Prisma.InputJsonObject {
  const { vehiclePhotos, location, ...readings } = evidence;
  return {
    ...readings,
    ...(vehiclePhotos && { vehiclePhotos: { ...vehiclePhotos } }),
    ...(location !== undefined && { location: location && { ...location } }),
  };
}

export function buildCloseExecutionWhere(input: CloseOngoingTripInput): Prisma.TripExecutionWhereInput | undefined {
  if (input.otpChannel === 'NONE' || !input.otp) return undefined;
  if (input.otpChannel === 'YARD_RECEIVER_OTP') {
    return { OR: [{ yardReceiverOtp: input.otp }, { dropOtp: input.otp }] };
  }
  if (input.otpChannel === 'B2C_LINK_OTP') {
    return { OR: [{ b2cLinkOtp: input.otp }, { dropOtp: input.otp }] };
  }
  return { dropOtp: input.otp };
}

export function buildHistoryWhere(driverId: string, query: TripHistoryQuery): Record<string, unknown> {
  const endedAtFilter: Record<string, unknown> = { not: null };
  if (query.from) endedAtFilter.gte = query.from;
  if (query.to) endedAtFilter.lte = query.to;

  const where: Record<string, unknown> = {
    driverId,
    status: { in: ['CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED'] },
    execution: { endedAt: endedAtFilter },
  };

  if (query.filter === 'completed') {
    where.closure = { outcome: 'COMPLETED' };
  }
  if (query.filter === 'issues') {
    where.OR = [
      { concerns: { some: { status: { in: [...HISTORY_CONCERN_STATUSES] } } } },
      { closure: { outcome: { in: ['CLOSED_BY_ADMIN', 'MISSED', 'CANCELLED'] } } },
    ];
  }
  return where;
}

export function toDriverConcern(record: any): DriverConcern {
  return {
    id: record.id,
    tripId: record.tripId,
    type: record.type,
    reason: record.reason,
    description: record.description,
    status: record.status,
    remark: record.remark,
    createdAt: record.createdAt.toISOString(),
    location:
      record.latitude === null || record.longitude === null
        ? null
        : { latitude: Number(record.latitude), longitude: Number(record.longitude) },
  };
}

export function toTripRecord(trip: any, otpEmailEnabled: boolean): TripRecord {
  const route = trip.route ?? {};
  const contact = trip.contact ?? {};
  const execution = trip.execution ?? {};
  const commercial = trip.commercial ?? {};
  const latestConcern = trip.concerns?.[0] ? toDriverConcern(trip.concerns[0]) : null;

  return {
    id: trip.id,
    code: trip.code,
    orderId: trip.orderId ?? null,
    pickupRegionId: trip.pickupRegionId ?? trip.order?.pickupRegionId ?? null,
    driverId: trip.driverId,
    status: trip.status,
    entityType: (trip.entityType ?? 'B2B') as TripEntityType,
    category: (trip.category ?? 'DELIVERY') as TripCategory,
    b2cType: (trip.b2cType ?? null) as B2cTripType | null,
    otpRequired: trip.otpRequired ?? true,
    customChecklistConfig: (trip.customChecklistConfig ?? null) as CustomChecklistConfigItem[] | null,
    ...(trip.category === 'OTHER_WORKS' && trip.entityType !== 'B2C' && {
      customChecklistItems: (execution.customChecklistItems ?? []) as CustomChecklistItemDto[],
    }),
    workType: trip.order?.workType ?? null,
    scheduledAt: trip.scheduledAt,
    scheduledStartAt: trip.scheduledStartAt ?? trip.scheduledAt ?? null,
    scheduledEndAt: trip.scheduledEndAt ?? null,
    reportingAt: trip.reportingAt ?? null,
    pickupLatitude: route.pickupLatitude ?? 0,
    pickupLongitude: route.pickupLongitude ?? 0,
    destinationLatitude: route.destinationLatitude ?? 0,
    destinationLongitude: route.destinationLongitude ?? 0,
    pickupAddress: route.pickupAddress ?? '',
    dropAddress: route.dropAddress ?? '',
    pickupShortName: route.pickupShortName ?? null,
    dropShortName: route.dropShortName ?? null,
    routeShortLabel: route.routeShortLabel ?? null,
    company: trip.company,
    vehicleNeeded: route.vehicleNeeded ?? '',
    distanceKm: route.distanceKm ?? 0,
    etaMinutes: route.etaMinutes ?? 0,
    contactName: contact.contactName ?? '',
    contactPhone: contact.contactPhone ?? '',
    contactCompanyLabel: contact.contactCompanyLabel ?? '',
    // shortcut: audit entries can hide later instructions, separate audit storage to remove this limit
    notes: trip.notes?.split(/(?:^|\n)\[\d{4}-\d{2}-\d{2}T[^\]\n]+\] (?:Reassigned from driver |Vehicle replaced from |Delivery OTP regenerated by admin |OTP lockout emergency override by admin )/)[0].trim() || null,
    concernPending: latestConcern?.status === 'PENDING_REVIEW',
    latestConcern,
    dropOtp: execution.dropOtp ?? null,
    yardReceiverOtp: execution.yardReceiverOtp ?? null,
    b2cLinkOtp: execution.b2cLinkOtp ?? null,
    closeSelfiePath: execution.closeSelfiePath ?? null,
    closureWorkflow: {
      staged: trip.stagedClosure ?? false,
      expenseCount: trip._count?.expenses ?? 0,
      zeroExpensesConfirmed: Boolean(trip.zeroExpensesConfirmedAt),
      evidence: trip.closureEvidence ?? null,
      emailAvailable: otpEmailEnabled && Boolean(tripOtpRecipient(trip)),
      email: otpEmailEnabled ? trip.otpEmail ?? null : null,
    },
    startOdometerReading: execution.startOdometerReading ?? null,
    startLocation: execution.startLatitude != null && execution.startLongitude != null
      ? { latitude: Number(execution.startLatitude), longitude: Number(execution.startLongitude) }
      : null,
    endOdometerReading: execution.endOdometerReading ?? null,
    odometerDistanceKm: execution.odometerDistanceKm ?? null,
    gpsDistanceKm: execution.gpsDistanceKm ?? null,
    discrepancyPercent: execution.discrepancyPercent ?? null,
    payoutHoldStatus: (commercial.payoutHoldStatus ?? 'NONE') as TripPayoutHoldStatus,
    startedAt: execution.startedAt ?? null,
    completedAt: execution.completedAt ?? null,
    walletCreditAmount: commercial.walletCreditAmount ?? null,
  };
}

export function toHistoryTripRecord(trip: any): HistoryTripRecord {
  const route = trip.route ?? {};
  const execution = trip.execution ?? {};
  const closure = trip.closure ?? {};
  const commercial = trip.commercial ?? {};
  if (!execution.endedAt) {
    throw new Error(`Trip ${trip.id} is missing execution.endedAt`);
  }
  return {
    id: trip.id,
    code: trip.code,
    scheduledAt: trip.scheduledAt,
    scheduledStartAt: trip.scheduledStartAt ?? trip.scheduledAt ?? null,
    scheduledEndAt: trip.scheduledEndAt ?? null,
    reportingAt: trip.reportingAt ?? null,
    endedAt: execution.endedAt,
    pickupAddress: route.pickupAddress ?? '',
    dropAddress: route.dropAddress ?? '',
    company: trip.company,
    distanceKm: route.distanceKm ?? null,
    outcome: closure.outcome ?? null,
    payoutStatus: commercial.payoutStatus ?? null,
    walletCreditAmount: commercial.walletCreditAmount ?? null,
    payoutCreditedAt: commercial.payoutCreditedAt ?? null,
    concerns: trip.concerns ?? [],
  };
}

export function toHistoryTripDetailsRecord(trip: any): HistoryTripDetailsRecord {
  const closure = trip.closure ?? {};
  const execution = trip.execution ?? {};
  return {
    ...toHistoryTripRecord(trip),
    startedAt: execution.startedAt ?? null,
    closedBy: closure.closedBy ?? null,
    closureNote: closure.closureNote ?? null,
    closureNotedAt: closure.closureNotedAt ?? null,
    expenses: trip.expenses ?? [],
  };
}
