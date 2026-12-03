import { isDeepStrictEqual } from 'node:util';
import { Prisma, PrismaClient } from '@prisma/client';
import { hasUnapprovedOutsourcedShare } from '@shared/payout/outsourced-share.repository';
import { postTripEarning } from '@modules/financial-ledger/repositories/ledger-posting.repository';
import { convertReservedToUsedCredit, estimateClientCharge } from '@shared/credit/revolving-credit.helper';
import { BadRequestError, ConflictError } from '@shared/errors/app.error';
import {
  B2cTripType, ClosureEvidenceDto, Coordinates, CustomChecklistConfigItem, CustomChecklistItemDto,
  DriverConcern, DriverPayoutRateConfig, DriverType,
  HandoverChecklistDto, TripCategory,
  TripClosureEmailDelivery, TripEntityType, TripExpenseItem, TripHistoryQuery, TripPayoutHoldStatus, TripVehicleDetails, VehicleAnglePhotosDto,
  VehicleChangeProgressState,
} from '../types/driver-trips.types';
import { applyChartPayout } from './trip-chart-payout.repository';
import { enqueueTripOtpEmail } from './trip-otp-email.repository';
import { TripPayoutSnapshotService, tripPayoutSnapshotService } from '../utils/trip-payout-snapshot.calculator';
import {
  ACTIVE_TRIP_INCLUDE, buildCloseExecutionUpdateData, buildCloseExecutionWhere,
  buildHistoryWhere, buildStartExecutionData, closureEvidenceJson,
  HISTORY_DETAILS_INCLUDE, HISTORY_TRIP_INCLUDE, toDriverConcern,
  toHistoryTripDetailsRecord, toHistoryTripRecord, toTripRecord,
  vehicleChangeProgressFrom,
} from './driver-trips.mapper';

type DecimalLike = number | string | { toString(): string };

export interface TripRecord {
  id: string;
  code: string;
  orderId?: string | null;
  pickupRegionId?: string | null;
  driverId: string;
  status: string;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  otpRequired: boolean;
  customChecklistConfig: CustomChecklistConfigItem[] | null;
  customChecklistItems?: CustomChecklistItemDto[];
  /** From linked order when category is OTHER_WORKS; otherwise null. */
  workType: string | null;
  scheduledAt: Date;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  destinationLatitude: DecimalLike;
  destinationLongitude: DecimalLike;
  pickupAddress: string;
  dropAddress: string;
  pickupShortName?: string | null;
  dropShortName?: string | null;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  vehicle?: TripVehicleDetails | null;
  secondaryVehicle?: TripVehicleDetails | null;
  distanceKm: DecimalLike;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  contactCompanyLabel: string;
  notes: string | null;
  concernPending: boolean;
  latestConcern: DriverConcern | null;
  // Vehicle Change leg lifecycle (null for other categories).
  vehicleChangeProgress?: VehicleChangeProgressState | null;
  dropOtp?: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  closeSelfiePath: string | null;
  startOdometerReading: DecimalLike | null;
  endOdometerReading: DecimalLike | null;
  odometerDistanceKm: DecimalLike | null;
  gpsDistanceKm: DecimalLike | null;
  discrepancyPercent: DecimalLike | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  startedAt: Date | null;
  startLocation: Coordinates | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
  expenses?: TripExpenseItem[];
  closureWorkflow?: {
    staged: boolean;
    expenseCount: number;
    zeroExpensesConfirmed: boolean;
    evidence: ClosureEvidenceDto | null;
    emailAvailable: boolean;
    email: TripClosureEmailDelivery | null;
  };
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  hasOngoingTrip(driverId: string, excludeTripId?: string): Promise<boolean>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  findRegionContextForDriver(tripId: string, driverId: string): Promise<{ id: string; pickupRegionId: string | null } | null>;
  setCloseSelfiePath(tripId: string, driverId: string, objectKey: string, deferOtpEmail?: boolean): Promise<boolean>;
  confirmZeroExpenses(tripId: string, driverId: string, now: Date): Promise<TripRecord | null>;
  saveClosureEvidence(tripId: string, driverId: string, evidence: ClosureEvidenceDto): Promise<TripRecord | null>;
  requestClosureOtp(tripId: string, driverId: string, now: Date): Promise<TripRecord | null>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  startVehicleChangeLeg(input: StartVehicleChangeLegInput): Promise<TripRecord | null>;
  closeVehicleChangeLeg(input: CloseVehicleChangeLegInput): Promise<TripRecord | null>;
  saveChecklistItem(tripId: string, driverId: string, item: CustomChecklistItemDto): Promise<CustomChecklistItemDto[] | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  saveDiscrepancyExplanation(tripId: string, driverId: string, explanation: string): Promise<boolean>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
  findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null>;
  findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]>;
  findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null>;
  findAccountsAdminUserIds(): Promise<string[]>;
  findCompanyIdByOrderId(orderId: string): Promise<string | null>;
}

export interface CreateTripExpenseInput {
  tripId: string;
  driverId: string;
  type: 'FUEL' | 'TOLL' | 'PARKING' | 'FOOD' | 'ACCOMMODATION';
  amount: number;
  description: string | null;
  receiptPath: string | null;
  receiptContentType?: string | null;
}

export interface StartAssignedTripInput {
  tripId: string;
  driverId: string;
  selfiePath?: string | null;
  startOdometerReading: number;
  startOdometerPhotoPath: string;
  vehiclePhotos?: VehicleAnglePhotosDto | null;
  secondaryVehiclePhotos?: VehicleAnglePhotosDto | null;
  handoverChecklist?: HandoverChecklistDto | null;
  customChecklistItems?: CustomChecklistItemDto[] | null;
  startedAt: Date;
  maxScheduledAt?: Date;
  location?: { latitude: number; longitude: number } | null;
}

export interface StartVehicleChangeLegInput extends StartAssignedTripInput {
  legIndex: 1 | 2;
}

// Closes leg 1 of a Vehicle Change trip; the trip stays ONGOING for leg 2.
export interface CloseVehicleChangeLegInput extends CloseOngoingTripInput {
  legIndex: 1;
}

export interface CloseOngoingTripInput {
  tripId: string;
  driverId: string;
  otp: string | null;
  otpChannel: 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'B2C_LINK_OTP' | 'NONE';
  confirmZeroExpenses?: boolean;
  savedEvidence?: ClosureEvidenceDto;
  checkedChecklistItems?: CustomChecklistItemDto[];
  selfiePath?: string | null;
  endOdometerReading: number;
  endOdometerPhotoPath: string;
  closeVehiclePhotos?: VehicleAnglePhotosDto | null;
  odometerDistanceKm: number;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  gpsSignalPoor: boolean;
  driverExplanation: string | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  completedAt: Date;
  location?: { latitude: number; longitude: number } | null;
  outcome: 'COMPLETED';
  closedBy: 'DRIVER';
  payoutStatus: 'CREDITED' | 'DECIDED_BY_ADMIN';
}

export interface HistoryTripRecord {
  id: string;
  code: string;
  scheduledAt: Date;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  endedAt: Date;
  pickupAddress: string;
  dropAddress: string;
  company: string;
  distanceKm: DecimalLike | null;
  outcome: string | null;
  payoutStatus: string | null;
  walletCreditAmount: DecimalLike | null;
  payoutCreditedAt: Date | null;
  concerns: Array<{
    id: string; type: string; reason: string; description: string;
    status: string; remark: string | null; createdAt: Date; updatedAt?: Date | null;
  }>;
}

export interface HistoryTripDetailsRecord extends HistoryTripRecord {
  startedAt: Date | null;
  closedBy: string | null;
  closureNote: string | null;
  closureNotedAt: Date | null;
  expenses: Array<{
    id: string; type: string; amount: DecimalLike; description: string | null; receiptPath: string | null;
  }>;
}

export class PrismaDriverTripsRepository implements IDriverTripsRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly payoutSnapshotService: TripPayoutSnapshotService = tripPayoutSnapshotService,
    private readonly sendOtpEmail = false,
  ) {}

  async findActiveByDriverId(driverId: string): Promise<TripRecord[]> {
    const trips = await this.prisma.trip.findMany({
      where: { driverId, status: { in: ['ASSIGNED', 'ONGOING'] } },
      orderBy: [{ status: 'desc' }, { scheduledAt: 'asc' }],
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trips.map((trip) => toTripRecord(trip, this.sendOtpEmail));
  }

  async hasOngoingTrip(driverId: string, excludeTripId?: string): Promise<boolean> {
    const ongoing = await this.prisma.trip.findFirst({
      where: {
        driverId,
        status: 'ONGOING',
        ...(excludeTripId ? { id: { not: excludeTripId } } : {}),
      },
      select: { id: true },
    });
    return ongoing !== null;
  }

  async findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, driverId },
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trip ? toTripRecord(trip, this.sendOtpEmail) : null;
  }

  async findRegionContextForDriver(
    tripId: string,
    driverId: string,
  ): Promise<{ id: string; pickupRegionId: string | null } | null> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, driverId },
      select: {
        id: true,
        pickupRegionId: true,
        order: { select: { pickupRegionId: true } },
      },
    });
    if (!trip) return null;
    return {
      id: trip.id,
      pickupRegionId: trip.pickupRegionId ?? trip.order?.pickupRegionId ?? null,
    };
  }

  async findAccountsAdminUserIds(): Promise<string[]> {
    const admins = await this.prisma.admin.findMany({
      where: { role: 'ACCOUNTS', user: { status: 'ACTIVE' } },
      select: { userId: true },
    });
    return admins.map((admin) => admin.userId);
  }

  async findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]> {
    const where = buildHistoryWhere(driverId, query);
    if (query.cursor) {
      const cursorExists = await this.prisma.trip.findFirst({
        where: { ...where, id: query.cursor },
        select: { id: true },
      });
      if (!cursorExists) return [];
    }
    const trips = await this.prisma.trip.findMany({
      where,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      take: query.limit + 1,
      orderBy: [{ execution: { endedAt: 'desc' } }, { id: 'desc' }],
      include: HISTORY_TRIP_INCLUDE,
    });
    return trips.map((trip) => toHistoryTripRecord(trip));
  }

  async findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: {
        id: tripId,
        driverId,
        status: { in: ['CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED'] },
        execution: { endedAt: { not: null } },
      },
      include: HISTORY_DETAILS_INCLUDE,
    });
    return trip ? toHistoryTripDetailsRecord(trip) : null;
  }

  async findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null> {
    const record = await this.prisma.concern.findFirst({ where: { id: concernId, driverId } });
    return record ? toDriverConcern(record) : null;
  }

  async setCloseSelfiePath(tripId: string, driverId: string, objectKey: string, deferOtpEmail = false): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const trip = await tx.trip.updateMany({
        where: { id: tripId, driverId, status: 'ONGOING' },
        data: { updatedAt: now, ...(deferOtpEmail && { stagedClosure: true }) },
      });
      if (!trip.count) return false;
      await tx.tripExecution.upsert({
        where: { tripId },
        create: { tripId, closeSelfiePath: objectKey },
        update: { closeSelfiePath: objectKey },
      });
      if (this.sendOtpEmail && !deferOtpEmail) {
        const current = await tx.trip.findUniqueOrThrow({ where: { id: tripId }, select: { stagedClosure: true } });
        if (!current.stagedClosure) await enqueueTripOtpEmail(tx, tripId, now);
      }
      return true;
    });
  }

  async confirmZeroExpenses(tripId: string, driverId: string, now: Date): Promise<TripRecord | null> {
    await this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: { id: tripId, driverId, status: 'ONGOING' },
        select: { category: true, vehicleChangeProgress: true, _count: { select: { expenses: true } } },
      });
      if (!trip) return;
      const progress = vehicleChangeProgressFrom(trip.vehicleChangeProgress);
      // In leg 2, leg 1's expenses must not block a fresh zero confirmation.
      const inLeg2 = trip.category === 'VEHICLE_CHANGE'
        && progress.leg1.status === 'CLOSED' && progress.leg2.status !== 'CLOSED';
      const legExpenseCount = inLeg2
        ? trip._count.expenses - progress.leg1.expenseCount
        : trip._count.expenses;
      if (legExpenseCount > 0) return;
      await tx.trip.updateMany({
        where: { id: tripId, driverId, status: 'ONGOING', zeroExpensesConfirmedAt: null },
        data: { zeroExpensesConfirmedAt: now },
      });
    });
    const trip = await this.findByIdForDriver(tripId, driverId);
    return trip?.status === 'ONGOING' ? trip : null;
  }

  async saveClosureEvidence(tripId: string, driverId: string, evidence: ClosureEvidenceDto): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.trip.updateMany({
        where: {
          id: tripId, driverId, status: 'ONGOING', execution: { closeSelfiePath: { not: null } },
          OR: [{ zeroExpensesConfirmedAt: { not: null } }, { expenses: { some: {} } }],
        },
        data: { stagedClosure: true, closureEvidence: closureEvidenceJson(evidence) },
      });
      return saved.count === 1 ? this.readClosureTrip(tx, tripId) : null;
    });
  }

  async requestClosureOtp(tripId: string, driverId: string, now: Date): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.trip.updateMany({
        where: { id: tripId, driverId, status: 'ONGOING', stagedClosure: true, closureEvidence: { not: Prisma.DbNull } },
        data: { updatedAt: now },
      });
      if (locked.count !== 1) return null;
      if (this.sendOtpEmail) await enqueueTripOtpEmail(tx, tripId, now, true);
      return this.readClosureTrip(tx, tripId);
    });
  }

  private async readClosureTrip(tx: Prisma.TransactionClient, tripId: string): Promise<TripRecord> {
    const trip = await tx.trip.findUniqueOrThrow({ where: { id: tripId }, include: ACTIVE_TRIP_INCLUDE });
    return toTripRecord(trip, this.sendOtpEmail);
  }

  async startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const ongoingTrip = await tx.trip.findFirst({
        where: {
          driverId: input.driverId,
          status: 'ONGOING',
          id: { not: input.tripId },
        },
        select: { id: true },
      });
      if (ongoingTrip) {
        throw new ConflictError('Complete your ongoing trip before starting another trip');
      }

      const claimed = await tx.trip.updateMany({
        where: {
          id: input.tripId,
          driverId: input.driverId,
          status: 'ASSIGNED',
          scheduledAt: { lte: input.maxScheduledAt ?? input.startedAt },
        },
        data: { status: 'ONGOING' },
      });
      if (claimed.count !== 1) return null;

      const executionData = buildStartExecutionData(input);
      const startedTrip = await tx.trip.update({
        where: { id: input.tripId },
        data: { execution: { upsert: { create: executionData, update: executionData } } },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (startedTrip.orderId) {
        await tx.order.update({ where: { id: startedTrip.orderId }, data: { status: 'ONGOING' } });
      }
      return toTripRecord(startedTrip, this.sendOtpEmail);
    });
  }

  async startVehicleChangeLeg(input: StartVehicleChangeLegInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.trip.findFirst({
        where: { id: input.tripId, driverId: input.driverId },
        select: {
          status: true,
          vehicleChangeProgress: true,
          execution: { select: { startedAt: true } },
        },
      });
      if (!current) return null;
      const progress = vehicleChangeProgressFrom(current.vehicleChangeProgress);

      if (input.legIndex === 1) {
        if (current.status !== 'ASSIGNED' || progress.leg1.status !== 'ASSIGNED') return null;
        const claimed = await tx.trip.updateMany({
          where: {
            id: input.tripId,
            driverId: input.driverId,
            status: 'ASSIGNED',
            scheduledAt: { lte: input.maxScheduledAt ?? input.startedAt },
          },
          data: { status: 'ONGOING' },
        });
        if (claimed.count !== 1) return null;
      } else {
        if (current.status !== 'ONGOING'
          || progress.leg1.status !== 'CLOSED'
          || progress.leg2.status !== 'ASSIGNED') return null;
      }

      const legKey = input.legIndex === 1 ? 'leg1' : 'leg2';
      progress[legKey] = {
        ...progress[legKey],
        status: 'ONGOING',
        startedAt: input.startedAt.toISOString(),
        startOdometerReading: input.startOdometerReading,
      };

      const executionData = buildStartExecutionData(input);
      const isLeg2 = input.legIndex === 2;
      if (isLeg2 && current.execution?.startedAt) {
        // Trip-level startedAt stays at leg 1's start.
        executionData.startedAt = current.execution.startedAt;
      }
      const startedTrip = await tx.trip.update({
        where: { id: input.tripId },
        data: {
          vehicleChangeProgress: progress as unknown as Prisma.InputJsonValue,
          // Leg 2 begins a fresh closure cycle (expenses, evidence, OTP).
          ...(isLeg2
            ? { stagedClosure: false, zeroExpensesConfirmedAt: null, closureEvidence: Prisma.DbNull }
            : {}),
          execution: {
            upsert: {
              create: executionData,
              update: {
                ...executionData,
                ...(isLeg2
                  ? {
                      closeSelfiePath: null,
                      endOdometerReading: null,
                      endOdometerPhotoPath: null,
                      closeVehiclePhotos: Prisma.DbNull,
                      odometerDistanceKm: null,
                      gpsDistanceKm: null,
                      discrepancyPercent: null,
                      completedAt: null,
                      endedAt: null,
                    }
                  : {}),
              },
            },
          },
        },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (input.legIndex === 1 && startedTrip.orderId) {
        await tx.order.update({ where: { id: startedTrip.orderId }, data: { status: 'ONGOING' } });
      }
      return toTripRecord(startedTrip, this.sendOtpEmail);
    });
  }

  async closeVehicleChangeLeg(input: CloseVehicleChangeLegInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const executionWhere = buildCloseExecutionWhere(input);
      const closureWhere: Prisma.TripWhereInput = input.savedEvidence
        ? { stagedClosure: true, closureEvidence: { equals: closureEvidenceJson(input.savedEvidence) } }
        : { stagedClosure: false };
      const trip = await tx.trip.findFirst({
        where: {
          id: input.tripId, driverId: input.driverId, status: 'ONGOING',
          ...closureWhere,
          ...(executionWhere ? { execution: executionWhere } : {}),
        },
        select: {
          id: true,
          vehicleChangeProgress: true,
          execution: { select: { startedAt: true, startOdometerReading: true } },
          _count: { select: { expenses: true } },
        },
      });
      if (!trip) return null;

      const progress = vehicleChangeProgressFrom(trip.vehicleChangeProgress);
      if (progress.leg1.status !== 'ONGOING') return null;
      if (!input.confirmZeroExpenses && trip._count.expenses === 0) {
        throw new BadRequestError('Add trip expenses or confirm there are no expenses before closing the trip');
      }

      progress.leg1 = {
        status: 'CLOSED',
        startedAt: trip.execution?.startedAt?.toISOString() ?? progress.leg1.startedAt,
        completedAt: input.completedAt.toISOString(),
        startOdometerReading: trip.execution?.startOdometerReading != null
          ? Number(trip.execution.startOdometerReading)
          : progress.leg1.startOdometerReading,
        endOdometerReading: input.endOdometerReading,
        odometerDistanceKm: input.odometerDistanceKm,
        discrepancyPercent: input.discrepancyPercent,
        payoutHold: input.payoutHoldStatus === 'PENDING_REVIEW',
        expenseCount: trip._count.expenses,
      };

      // Snapshot leg 1 into progress; trip stays ONGOING, no payout yet.
      const executionUpdate = {
        ...buildCloseExecutionUpdateData(input),
        completedAt: null,
        endedAt: null,
      };
      const updated = await tx.trip.update({
        where: { id: trip.id },
        data: {
          vehicleChangeProgress: progress as unknown as Prisma.InputJsonValue,
          stagedClosure: false,
          closureEvidence: Prisma.DbNull,
          zeroExpensesConfirmedAt: null,
          execution: {
            upsert: {
              create: { dropOtp: input.otp, closeSelfiePath: input.selfiePath ?? null, ...executionUpdate },
              update: executionUpdate,
            },
          },
        },
        include: ACTIVE_TRIP_INCLUDE,
      });
      return toTripRecord(updated, this.sendOtpEmail);
    });
  }

  async saveChecklistItem(
    tripId: string,
    driverId: string,
    item: CustomChecklistItemDto,
  ): Promise<CustomChecklistItemDto[] | null> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.trip.updateMany({
        where: { id: tripId, driverId, status: 'ONGOING', entityType: 'B2B', category: 'OTHER_WORKS' },
        data: { updatedAt: new Date() },
      });
      if (locked.count !== 1) return null;

      const execution = await tx.tripExecution.findUnique({ where: { tripId }, select: { customChecklistItems: true } });
      const current = (execution?.customChecklistItems ?? []) as unknown as CustomChecklistItemDto[];
      const matches = (saved: CustomChecklistItemDto) => item.id ? saved.id === item.id : !saved.id && saved.label === item.label;
      const index = current.findIndex(matches);
      const items = current.filter((saved, position) => position === index || !matches(saved));
      if (index < 0) items.push(item);
      else items[index] = item;
      const data = { customChecklistItems: items as unknown as Prisma.InputJsonValue };
      await tx.tripExecution.upsert({ where: { tripId }, create: { tripId, ...data }, update: data });
      return items;
    });
  }

  async closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const executionWhere = buildCloseExecutionWhere(input);
      const closureWhere: Prisma.TripWhereInput = input.savedEvidence
        ? { stagedClosure: true, closureEvidence: { equals: closureEvidenceJson(input.savedEvidence) } }
        : { stagedClosure: false };
      const trip = await tx.trip.findFirst({
        where: {
          id: input.tripId, driverId: input.driverId, status: 'ONGOING',
          ...closureWhere,
          ...(executionWhere ? { execution: executionWhere } : {}),
        },
        select: {
          id: true, orderId: true, commercial: true,
          driver: { select: { driverType: true, payoutRateConfig: true, salaryPayoutPercent: true } },
          execution: { select: { startedAt: true, startOdometerReading: true, startOdometerPhotoPath: true } },
          expenses: { select: { id: true }, take: 1 },
          order: {
            select: {
              companyId: true,
              fare: { select: { amount: true } },
              company: { select: { driverSplitPercent: true, companySplitPercent: true } },
            },
          },
        },
      });
      if (!trip) return null;
      if (!input.confirmZeroExpenses && trip.expenses.length === 0) {
        throw new BadRequestError('Add trip expenses or confirm there are no expenses before closing the trip');
      }

      const claimed = await tx.trip.updateMany({
        where: {
          id: trip.id, driverId: input.driverId, status: 'ONGOING',
          ...closureWhere,
          ...(executionWhere ? { execution: executionWhere } : {}),
          ...(!input.confirmZeroExpenses ? { expenses: { some: {} } } : {}),
        },
        data: { status: 'CLOSED' },
      });
      if (claimed.count !== 1) return null;

      if (input.checkedChecklistItems) {
        // Re-read after locking the trip so a checklist edit cannot race the close.
        const execution = await tx.tripExecution.findUnique({
          where: { tripId: trip.id },
          select: { customChecklistItems: true },
        });
        if (!isDeepStrictEqual(execution?.customChecklistItems ?? [], input.checkedChecklistItems)) {
          throw new ConflictError('The checklist changed while closing the trip. Review it and try again.');
        }
      }

      if (trip.commercial?.payoutBatchId || (trip.commercial?.payoutStatus && trip.commercial.payoutStatus !== 'NONE')) {
        throw new ConflictError('Trip payout has already been processed');
      }

      const driverType = (trip.driver?.driverType ?? 'COMMISSION') as DriverType;
      const outsourcedCommercial = driverType === 'OUTSOURCED'
        ? await tx.tripCommercial.findUnique({ where: { tripId: trip.id }, select: { walletCreditAmount: true } })
        : null;
      const sharePending = driverType === 'OUTSOURCED' && (
        !outsourcedCommercial?.walletCreditAmount?.greaterThan(0) || await hasUnapprovedOutsourcedShare(tx, trip.id)
      );
      const company = trip.order?.company;
      // lock client billable amount from verified odometer distance
      let chartTripAmount: Prisma.Decimal | null = null;
      if (!trip.commercial?.tripAmount && trip.order?.companyId && (tx as any).clientPriceChart?.findFirst) {
        const charge = await estimateClientCharge(tx, trip.order.companyId, input.odometerDistanceKm);
        if (charge > 0) chartTripAmount = new Prisma.Decimal(charge);
      }
      const legacyResult = this.payoutSnapshotService.calculateAndSnapshot({
        driverType,
        rateConfig: (trip.driver?.payoutRateConfig ?? null) as DriverPayoutRateConfig | null,
        tripAmount: trip.commercial?.tripAmount ?? chartTripAmount ?? trip.order?.fare?.amount ?? null,
        driverSplitPercent: trip.commercial?.driverSplitPercent ?? company?.driverSplitPercent ?? null,
        companySplitPercent: trip.commercial?.companySplitPercent ?? company?.companySplitPercent ?? null,
        existingWalletCreditAmount: outsourcedCommercial?.walletCreditAmount ?? trip.commercial?.walletCreditAmount ?? null,
        odometerDistanceKm: input.odometerDistanceKm,
        calculatedAt: input.completedAt,
      });

      const isHeld = sharePending || input.payoutHoldStatus === 'PENDING_REVIEW';
      const snapshotResult = await applyChartPayout(tx, {
        tripId: trip.id,
        driverType,
        salaryPayoutPercent: trip.driver?.salaryPayoutPercent ?? null,
        startedAt: trip.execution?.startedAt ?? input.completedAt,
        distanceKm: input.odometerDistanceKm,
        isHeld,
        legacy: legacyResult,
      });
      const hasPositiveCredit = snapshotResult.walletCreditAmount.greaterThan(0);
      const commercial = {
        tripAmount: snapshotResult.tripAmount,
        driverSplitPercent: snapshotResult.driverSplitPercent,
        companySplitPercent: snapshotResult.companySplitPercent,
        companyShareAmount: snapshotResult.companyShareAmount,
        walletCreditAmount: snapshotResult.walletCreditAmount,
        payoutHoldStatus: sharePending ? ('PENDING_REVIEW' as const) : input.payoutHoldStatus,
        appliedDriverType: snapshotResult.appliedDriverType,
        payoutSnapshot: snapshotResult.payoutSnapshot as unknown as Prisma.InputJsonValue,
        payoutStatus: isHeld ? (sharePending && input.payoutHoldStatus !== 'PENDING_REVIEW' ? ('HELD_FOR_REVIEW' as const) : ('DECIDED_BY_ADMIN' as const)) : hasPositiveCredit ? ('CREDITED' as const) : ('NONE' as const),
        payoutCreditedAt: !isHeld && hasPositiveCredit ? input.completedAt : null,
      };
      const executionUpdate = buildCloseExecutionUpdateData(input);
      const closureData = { outcome: input.outcome, closedBy: input.closedBy };
      const verification = input.payoutHoldStatus === 'PENDING_REVIEW' && trip.execution?.startOdometerReading != null
        ? {
            startOdometerReading: trip.execution.startOdometerReading,
            startOdometerPhotoKey: trip.execution.startOdometerPhotoPath,
            endOdometerReading: input.endOdometerReading,
            endOdometerPhotoKey: input.endOdometerPhotoPath,
            odometerDistanceKm: input.odometerDistanceKm,
            gpsDistanceKm: input.gpsDistanceKm,
            discrepancyPercent: input.discrepancyPercent,
            driverExplanation: input.driverExplanation,
            isDiscrepancyHeld: true,
          }
        : null;

      const closedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: 'CLOSED',
          ...(input.savedEvidence && { closureEvidence: Prisma.DbNull }),
          execution: {
            upsert: {
              create: { dropOtp: input.otp, closeSelfiePath: input.selfiePath ?? null, ...executionUpdate },
              update: executionUpdate,
            },
          },
          closure: { upsert: { create: closureData, update: closureData } },
          commercial: { upsert: { create: commercial, update: commercial } },
          ...(verification ? { odometerVerification: { upsert: { create: verification, update: verification } } } : {}),
        },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (!isHeld && hasPositiveCredit) {
        await postTripEarning(tx, { id: trip.id, driverId: input.driverId }, snapshotResult.walletCreditAmount, input.completedAt);
      }
      if (trip.orderId) {
        await tx.order.update({ where: { id: trip.orderId }, data: { status: 'COMPLETED' } });
        if (trip.order?.companyId && (tx as any).companyCreditLimit?.findUnique) {
          const reservedAmt = trip.order.fare?.amount ?? snapshotResult.tripAmount ?? new Prisma.Decimal(0);
          const finalAmt = snapshotResult.tripAmount ?? trip.order.fare?.amount ?? new Prisma.Decimal(0);
          await convertReservedToUsedCredit(tx, trip.order.companyId, reservedAmt, finalAmt);
        }
      }
      return toTripRecord(closedTrip, this.sendOtpEmail);
    });
  }

  async saveDiscrepancyExplanation(tripId: string, driverId: string, explanation: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: {
          id: tripId,
          driverId,
          status: 'CLOSED',
          commercial: { is: { payoutHoldStatus: 'PENDING_REVIEW' } },
        },
        select: { id: true },
      });
      if (!trip) return false;

      await tx.tripExecution.upsert({
        where: { tripId },
        create: { tripId, driverExplanation: explanation },
        update: { driverExplanation: explanation },
      });
      await tx.tripOdometerVerification.updateMany({
        where: { tripId, isDiscrepancyHeld: true },
        data: { driverExplanation: explanation },
      });
      return true;
    });
  }

  async createTripExpense(input: CreateTripExpenseInput): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.updateMany({
        where: { id: input.tripId, driverId: input.driverId, status: 'ONGOING' },
        data: { updatedAt: new Date() },
      });
      if (trip.count !== 1) return false;
      if (input.receiptPath) {
        const receipt = await tx.tripExpenseReceiptUpload.createMany({
          data: [{
            tripId: input.tripId, driverId: input.driverId, objectKey: input.receiptPath,
            contentType: input.receiptContentType ?? 'application/octet-stream', consumedAt: new Date(),
          }],
          skipDuplicates: true,
        });
        if (receipt.count !== 1) return false;
      }
      await tx.tripExpense.create({
        data: {
          tripId: input.tripId, driverId: input.driverId, type: input.type,
          amount: input.amount, description: input.description, receiptPath: input.receiptPath,
        },
      });
      return true;
    });
  }

  async findCompanyIdByOrderId(orderId: string): Promise<string | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { companyId: true },
    });
    return order?.companyId ?? null;
  }
}
