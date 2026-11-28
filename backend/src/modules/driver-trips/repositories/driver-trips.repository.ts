import { Prisma, PrismaClient } from '@prisma/client';
import { postTripEarning } from '@modules/financial-ledger/repositories/ledger-posting.repository.js';
import { convertReservedToUsedCredit } from '@shared/credit/revolving-credit.helper.js';
import { BadRequestError, ConflictError } from '@shared/errors/app.error.js';
import {
  B2cTripType, CreateDriverConcernDto, CustomChecklistConfigItem, CustomChecklistItemDto,
  DriverConcern, DriverPayoutRateConfig, DriverType,
  HandoverChecklistDto, RaiseTripConcernDto, TripCategory,
  TripEntityType, TripHistoryQuery, TripPayoutHoldStatus, VehicleAnglePhotosDto,
} from '../types/driver-trips.types.js';
import { applyChartPayout } from '../services/trip-chart-payout.service.js';
import {
  isVehicleChangeParentAlreadyCredited,
  resolveVehicleChangeParentHold,
  shouldCreditVehicleChangeParentWallet,
} from '../services/vehicle-change-payout.policy.js';
import { TripPayoutSnapshotService, tripPayoutSnapshotService } from '../services/trip-payout-snapshot.service.js';
import {
  ACTIVE_TRIP_INCLUDE, buildCloseExecutionUpdateData, buildCloseExecutionWhere,
  buildHistoryWhere, buildStartExecutionData, fromLegacyTripConcernReason,
  HISTORY_DETAILS_INCLUDE, HISTORY_TRIP_INCLUDE, toDriverConcern,
  toHistoryTripDetailsRecord, toHistoryTripRecord, toTripRecord,
} from './driver-trips.mapper.js';

type DecimalLike = number | string | { toString(): string };

export interface TripRecord {
  id: string;
  code: string;
  orderId?: string | null;
  driverId: string;
  status: string;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  otpRequired: boolean;
  customChecklistConfig: CustomChecklistConfigItem[] | null;
  scheduledAt: Date;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  destinationLatitude: DecimalLike;
  destinationLongitude: DecimalLike;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  distanceKm: DecimalLike;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  notes: string | null;
  concernPending: boolean;
  latestConcern: DriverConcern | null;
  dropOtp?: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  closeSelfiePath: string | null;
  startOdometerReading: DecimalLike | null;
  startLatitude: DecimalLike | null;
  startLongitude: DecimalLike | null;
  endOdometerReading: DecimalLike | null;
  odometerDistanceKm: DecimalLike | null;
  gpsDistanceKm: DecimalLike | null;
  discrepancyPercent: DecimalLike | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
  parentTripId: string | null;
  legIndex: number | null;
  legs: TripRecord[];
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  findParentWithLegs(parentTripId: string, driverId: string): Promise<TripRecord | null>;
  /** Mirror child-leg holds onto parent commercial while exchange is in progress / settled. */
  syncParentHoldFromLegs(parentTripId: string, driverId: string): Promise<TripRecord | null>;
  markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean>;
  setCloseSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  settleVehicleChangeParent(input: {
    parentTripId: string;
    driverId: string;
    completedAt: Date;
    payoutHoldStatus: TripPayoutHoldStatus;
  }): Promise<TripRecord | null>;
  saveDiscrepancyExplanation(tripId: string, driverId: string, explanation: string): Promise<boolean>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
  findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null>;
  createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern>;
  hasPendingConcernOfType(tripId: string, driverId: string, type: DriverConcern['type']): Promise<boolean>;
  findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null>;
  findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]>;
  findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null>;
  findAccountsAdminUserIds(): Promise<string[]>;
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

export interface CloseOngoingTripInput {
  tripId: string;
  driverId: string;
  otp: string | null;
  otpChannel: 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'B2C_LINK_OTP' | 'NONE';
  confirmZeroExpenses?: boolean;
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
  /** Vehicle Change legs never credit wallet; parent settles after Leg 2. */
  skipPayout?: boolean;
  /** Skip marking order COMPLETED (parent closes order after Leg 2). */
  skipOrderCompletion?: boolean;
}

export interface HistoryTripRecord {
  id: string;
  code: string;
  scheduledAt: Date;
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
  ) {}

  async findActiveByDriverId(driverId: string): Promise<TripRecord[]> {
    const trips = await this.prisma.trip.findMany({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
        // Hide Vehicle Change child legs from the driver list (embedded on parent).
        parentTripId: null,
      },
      orderBy: [{ status: 'desc' }, { scheduledAt: 'asc' }],
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trips.map((trip) => toTripRecord(trip));
  }

  async findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, driverId },
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trip ? toTripRecord(trip) : null;
  }

  async findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null> {
    return this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, driverId: true, status: true },
    });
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

  async createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern> {
    const expectedTripStatus = concern.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING';
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: { id: tripId, driverId, status: expectedTripStatus },
        select: { id: true },
      });
      if (!trip) throw new ConflictError('Trip is no longer in a state that permits this concern');
      const created = await tx.concern.create({
        data: {
          tripId, driverId, type: concern.type, reason: concern.reason, description: concern.description,
          latitude: concern.location?.latitude ?? null, longitude: concern.location?.longitude ?? null,
        },
      });
      return toDriverConcern(created);
    });
  }

  async hasPendingConcernOfType(tripId: string, driverId: string, type: DriverConcern['type']): Promise<boolean> {
    const concern = await this.prisma.concern.findFirst({
      where: { tripId, driverId, type, status: 'PENDING_REVIEW' },
      select: { id: true },
    });
    return concern !== null;
  }

  async findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null> {
    const record = await this.prisma.concern.findFirst({ where: { id: concernId, driverId } });
    return record ? toDriverConcern(record) : null;
  }

  async markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: { id: tripId, driverId, status: 'ASSIGNED' },
        select: { id: true },
      });
      if (!trip) return false;
      await tx.concern.create({
        data: {
          tripId, driverId, type: 'PRE_TRIP',
          reason: fromLegacyTripConcernReason(concern.reason),
          description: (concern.description ?? '').slice(0, 300) || 'Concern raised',
        },
      });
      return true;
    });
  }

  async setCloseSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, driverId, status: 'ONGOING' },
      select: { id: true },
    });
    if (!trip) return false;
    await this.prisma.tripExecution.upsert({
      where: { tripId },
      create: { tripId, closeSelfiePath: objectKey },
      update: { closeSelfiePath: objectKey },
    });
    return true;
  }

  async startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: {
          id: input.tripId,
          driverId: input.driverId,
          status: 'ASSIGNED',
          scheduledAt: { lte: input.maxScheduledAt ?? input.startedAt },
        },
        select: { id: true, orderId: true, parentTripId: true },
      });
      if (!trip) return null;

      const executionData = buildStartExecutionData(input);
      const startedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: { status: 'ONGOING', execution: { upsert: { create: executionData, update: executionData } } },
        include: ACTIVE_TRIP_INCLUDE,
      });

      // Promote Vehicle Change parent + order when first leg starts.
      if (trip.parentTripId) {
        await tx.trip.updateMany({
          where: { id: trip.parentTripId, driverId: input.driverId, status: 'ASSIGNED' },
          data: { status: 'ONGOING' },
        });
        const parent = await tx.trip.findFirst({
          where: { id: trip.parentTripId },
          select: { orderId: true },
        });
        if (parent?.orderId) {
          await tx.order.update({ where: { id: parent.orderId }, data: { status: 'ONGOING' } });
        }
      } else if (trip.orderId) {
        await tx.order.update({ where: { id: trip.orderId }, data: { status: 'ONGOING' } });
      }
      return toTripRecord(startedTrip);
    });
  }

  async closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const executionWhere = buildCloseExecutionWhere(input);
      const trip = await tx.trip.findFirst({
        where: {
          id: input.tripId, driverId: input.driverId, status: 'ONGOING',
          ...(executionWhere ? { execution: executionWhere } : {}),
        },
        select: {
          id: true, orderId: true, commercial: true,
          driver: { select: { driverType: true, payoutRateConfig: true, salaryPayoutPercent: true } },
          execution: { select: { startedAt: true } },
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
          ...(executionWhere ? { execution: executionWhere } : {}),
          ...(!input.confirmZeroExpenses ? { expenses: { some: {} } } : {}),
        },
        data: { status: 'CLOSED' },
      });
      if (claimed.count !== 1) return null;

      if (
        !input.skipPayout &&
        (trip.commercial?.payoutBatchId || (trip.commercial?.payoutStatus && trip.commercial.payoutStatus !== 'NONE'))
      ) {
        throw new ConflictError('Trip payout has already been processed');
      }

      const executionUpdate = buildCloseExecutionUpdateData(input);
      const closureData = { outcome: input.outcome, closedBy: input.closedBy };
      const skipPayout = input.skipPayout === true;

      let commercial:
        | {
            tripAmount: Prisma.Decimal | null;
            driverSplitPercent: Prisma.Decimal | null;
            companySplitPercent: Prisma.Decimal | null;
            companyShareAmount: Prisma.Decimal | null;
            walletCreditAmount: Prisma.Decimal;
            payoutHoldStatus: TripPayoutHoldStatus;
            appliedDriverType: DriverType;
            payoutSnapshot: Prisma.InputJsonValue;
            payoutStatus: 'CREDITED' | 'DECIDED_BY_ADMIN' | 'NONE';
            payoutCreditedAt: Date | null;
          }
        | undefined;

      let snapshotWalletCredit: Prisma.Decimal | null = null;
      let isHeld = false;
      let hasPositiveCredit = false;

      if (skipPayout) {
        // Vehicle Change legs: persist hold/discrepancy status, never credit wallet.
        isHeld = input.payoutHoldStatus === 'PENDING_REVIEW';
        commercial = {
          tripAmount: trip.commercial?.tripAmount ?? null,
          driverSplitPercent: trip.commercial?.driverSplitPercent ?? null,
          companySplitPercent: trip.commercial?.companySplitPercent ?? null,
          companyShareAmount: trip.commercial?.companyShareAmount ?? null,
          walletCreditAmount: new Prisma.Decimal(0),
          payoutHoldStatus: input.payoutHoldStatus,
          appliedDriverType: (trip.driver?.driverType ?? 'COMMISSION') as DriverType,
          payoutSnapshot: {
            skippedWalletCredit: true,
            reason: 'VEHICLE_CHANGE_LEG',
            odometerDistanceKm: String(input.odometerDistanceKm),
            calculatedAt: input.completedAt.toISOString(),
          } as unknown as Prisma.InputJsonValue,
          payoutStatus: isHeld ? ('DECIDED_BY_ADMIN' as const) : ('NONE' as const),
          payoutCreditedAt: null,
        };
      } else {
        const company = trip.order?.company;
        const driverType = (trip.driver?.driverType ?? 'COMMISSION') as DriverType;
        const legacyResult = this.payoutSnapshotService.calculateAndSnapshot({
          driverType,
          rateConfig: (trip.driver?.payoutRateConfig ?? null) as DriverPayoutRateConfig | null,
          tripAmount: trip.commercial?.tripAmount ?? trip.order?.fare?.amount ?? null,
          driverSplitPercent: trip.commercial?.driverSplitPercent ?? company?.driverSplitPercent ?? null,
          companySplitPercent: trip.commercial?.companySplitPercent ?? company?.companySplitPercent ?? null,
          existingWalletCreditAmount: trip.commercial?.walletCreditAmount ?? null,
          odometerDistanceKm: input.odometerDistanceKm,
          calculatedAt: input.completedAt,
        });

        isHeld = input.payoutHoldStatus === 'PENDING_REVIEW';
        const snapshotResult = await applyChartPayout(tx, {
          tripId: trip.id,
          driverType,
          salaryPayoutPercent: trip.driver?.salaryPayoutPercent ?? null,
          startedAt: trip.execution?.startedAt ?? input.completedAt,
          distanceKm: input.odometerDistanceKm,
          isHeld,
          legacy: legacyResult,
        });
        hasPositiveCredit = snapshotResult.walletCreditAmount.greaterThan(0);
        snapshotWalletCredit = snapshotResult.walletCreditAmount;
        commercial = {
          tripAmount: snapshotResult.tripAmount,
          driverSplitPercent: snapshotResult.driverSplitPercent,
          companySplitPercent: snapshotResult.companySplitPercent,
          companyShareAmount: snapshotResult.companyShareAmount,
          walletCreditAmount: snapshotResult.walletCreditAmount,
          payoutHoldStatus: input.payoutHoldStatus,
          appliedDriverType: snapshotResult.appliedDriverType,
          payoutSnapshot: snapshotResult.payoutSnapshot as unknown as Prisma.InputJsonValue,
          payoutStatus: isHeld ? ('DECIDED_BY_ADMIN' as const) : hasPositiveCredit ? ('CREDITED' as const) : ('NONE' as const),
          payoutCreditedAt: !isHeld && hasPositiveCredit ? input.completedAt : null,
        };
      }

      const closedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: 'CLOSED',
          execution: {
            upsert: {
              create: { dropOtp: input.otp, closeSelfiePath: input.selfiePath ?? null, ...executionUpdate },
              update: executionUpdate,
            },
          },
          closure: { upsert: { create: closureData, update: closureData } },
          ...(commercial ? { commercial: { upsert: { create: commercial, update: commercial } } } : {}),
        },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (!skipPayout && !isHeld && hasPositiveCredit && snapshotWalletCredit) {
        await postTripEarning(tx, { id: trip.id, driverId: input.driverId }, snapshotWalletCredit, input.completedAt);
      }
      if (!input.skipOrderCompletion && trip.orderId) {
        await tx.order.update({ where: { id: trip.orderId }, data: { status: 'COMPLETED' } });
        if (trip.order?.companyId && (tx as any).companyCreditLimit?.findUnique) {
          const reservedAmt = trip.order.fare?.amount ?? commercial?.tripAmount ?? new Prisma.Decimal(0);
          const finalAmt = commercial?.tripAmount ?? trip.order.fare?.amount ?? new Prisma.Decimal(0);
          await convertReservedToUsedCredit(tx, trip.order.companyId, reservedAmt, finalAmt);
        }
      }
      return toTripRecord(closedTrip);
    });
  }

  /** Reload parent with nested legs after a child leg mutation. */
  async findParentWithLegs(parentTripId: string, driverId: string): Promise<TripRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: parentTripId, driverId, parentTripId: null },
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trip ? toTripRecord(trip) : null;
  }

  async syncParentHoldFromLegs(parentTripId: string, driverId: string): Promise<TripRecord | null> {
    const parent = await this.prisma.trip.findFirst({
      where: { id: parentTripId, driverId, parentTripId: null },
      select: {
        id: true,
        status: true,
        commercial: { select: { payoutStatus: true, payoutBatchId: true } },
        childLegs: {
          select: {
            status: true,
            commercial: { select: { payoutHoldStatus: true } },
          },
        },
      },
    });
    if (!parent) return null;

    // Do not rewrite after wallet already credited / batched.
    if (parent.commercial?.payoutBatchId || parent.commercial?.payoutStatus === 'CREDITED') {
      return this.findParentWithLegs(parentTripId, driverId);
    }

    const anyLegHeld = parent.childLegs.some(
      (leg) => leg.commercial?.payoutHoldStatus === 'PENDING_REVIEW',
    );
    const hold: TripPayoutHoldStatus = anyLegHeld ? 'PENDING_REVIEW' : 'NONE';
    const allLegsClosed =
      parent.childLegs.length > 0 && parent.childLegs.every((leg) => leg.status === 'CLOSED');

    await this.prisma.tripCommercial.upsert({
      where: { tripId: parent.id },
      create: {
        tripId: parent.id,
        payoutHoldStatus: hold,
        payoutStatus: hold === 'PENDING_REVIEW' ? 'DECIDED_BY_ADMIN' : 'NONE',
      },
      update: {
        payoutHoldStatus: hold,
        ...(hold === 'PENDING_REVIEW'
          ? { payoutStatus: 'DECIDED_BY_ADMIN', payoutCreditedAt: null }
          : {}),
      },
    });

    // Parent stays ONGOING until every leg is closed; then CLOSED.
    if (allLegsClosed && parent.status !== 'CLOSED') {
      await this.prisma.trip.update({
        where: { id: parent.id },
        data: { status: 'CLOSED' },
      });
    } else if (!allLegsClosed && parent.status === 'ASSIGNED' && parent.childLegs.some((l) => l.status !== 'ASSIGNED')) {
      await this.prisma.trip.update({
        where: { id: parent.id },
        data: { status: 'ONGOING' },
      });
    }

    return this.findParentWithLegs(parentTripId, driverId);
  }

  async settleVehicleChangeParent(input: {
    parentTripId: string;
    driverId: string;
    completedAt: Date;
    payoutHoldStatus: TripPayoutHoldStatus;
  }): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const openLegs = await tx.trip.count({
        where: {
          parentTripId: input.parentTripId,
          driverId: input.driverId,
          status: { not: 'CLOSED' },
        },
      });
      if (openLegs > 0) return null;

      const parent = await tx.trip.findFirst({
        where: { id: input.parentTripId, driverId: input.driverId, status: { in: ['ONGOING', 'ASSIGNED'] } },
        select: {
          id: true,
          orderId: true,
          commercial: true,
          driver: { select: { driverType: true, payoutRateConfig: true, salaryPayoutPercent: true } },
          execution: { select: { startedAt: true } },
          order: {
            select: {
              companyId: true,
              fare: { select: { amount: true } },
              company: { select: { driverSplitPercent: true, companySplitPercent: true } },
            },
          },
          childLegs: {
            select: {
              status: true,
              legIndex: true,
              execution: {
                select: {
                  odometerDistanceKm: true,
                  discrepancyPercent: true,
                  driverExplanation: true,
                  startedAt: true,
                },
              },
              commercial: { select: { payoutHoldStatus: true } },
            },
          },
        },
      });
      if (!parent) {
        // Idempotent: already closed parent.
        const existing = await tx.trip.findFirst({
          where: { id: input.parentTripId, driverId: input.driverId },
          include: ACTIVE_TRIP_INCLUDE,
        });
        return existing ? toTripRecord(existing) : null;
      }

      const allLegsClosed = parent.childLegs.length > 0 && parent.childLegs.every((leg) => leg.status === 'CLOSED');
      if (!allLegsClosed) {
        return null;
      }

      // Only skip settlement when wallet was already credited / batched.
      // DECIDED_BY_ADMIN from an earlier leg hold must still settle (freeze amount, no credit).
      if (isVehicleChangeParentAlreadyCredited({
        payoutBatchId: parent.commercial?.payoutBatchId,
        payoutStatus: parent.commercial?.payoutStatus,
      })) {
        const claimed = await tx.trip.updateMany({
          where: { id: parent.id, status: { in: ['ONGOING', 'ASSIGNED'] } },
          data: { status: 'CLOSED' },
        });
        if (claimed.count === 1) {
          await tx.tripClosure.upsert({
            where: { tripId: parent.id },
            create: { tripId: parent.id, outcome: 'COMPLETED', closedBy: 'DRIVER' },
            update: { outcome: 'COMPLETED', closedBy: 'DRIVER' },
          });
          if (parent.orderId) {
            await tx.order.update({ where: { id: parent.orderId }, data: { status: 'COMPLETED' } });
            if (parent.order?.companyId && (tx as any).companyCreditLimit?.findUnique) {
              const reservedAmt = parent.order.fare?.amount ?? parent.commercial?.tripAmount ?? new Prisma.Decimal(0);
              const finalAmt = parent.commercial?.tripAmount ?? parent.order.fare?.amount ?? new Prisma.Decimal(0);
              await convertReservedToUsedCredit(tx, parent.order.companyId, reservedAmt, finalAmt);
            }
          }
        }
        const settled = await tx.trip.findFirst({
          where: { id: parent.id },
          include: ACTIVE_TRIP_INCLUDE,
        });
        return settled ? toTripRecord(settled) : null;
      }

      const totalOdometerKm = parent.childLegs.reduce((sum, leg) => {
        const km = leg.execution?.odometerDistanceKm;
        return sum + (km == null ? 0 : Number(km));
      }, 0);

      // Parent hold if Leg 1 or Leg 2 (or this close) is pending review.
      const effectiveHold = resolveVehicleChangeParentHold({
        legHoldStatuses: parent.childLegs.map((leg) => leg.commercial?.payoutHoldStatus),
        closingLegHold: input.payoutHoldStatus,
      });

      const company = parent.order?.company;
      const driverType = (parent.driver?.driverType ?? 'COMMISSION') as DriverType;
      const legacyResult = this.payoutSnapshotService.calculateAndSnapshot({
        driverType,
        rateConfig: (parent.driver?.payoutRateConfig ?? null) as DriverPayoutRateConfig | null,
        tripAmount: parent.commercial?.tripAmount ?? parent.order?.fare?.amount ?? null,
        driverSplitPercent: parent.commercial?.driverSplitPercent ?? company?.driverSplitPercent ?? null,
        companySplitPercent: parent.commercial?.companySplitPercent ?? company?.companySplitPercent ?? null,
        existingWalletCreditAmount: parent.commercial?.walletCreditAmount ?? null,
        odometerDistanceKm: totalOdometerKm,
        calculatedAt: input.completedAt,
      });

      const isHeld = !shouldCreditVehicleChangeParentWallet(effectiveHold);
      const earliestLegStartedAt = parent.childLegs
        .map((leg) => leg.execution?.startedAt)
        .filter((value): value is Date => value instanceof Date)
        .sort((a, b) => a.getTime() - b.getTime())[0];
      const snapshotResult = await applyChartPayout(tx, {
        tripId: parent.id,
        driverType,
        salaryPayoutPercent: parent.driver?.salaryPayoutPercent ?? null,
        startedAt: parent.execution?.startedAt ?? earliestLegStartedAt ?? input.completedAt,
        distanceKm: totalOdometerKm,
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
        payoutHoldStatus: effectiveHold,
        appliedDriverType: snapshotResult.appliedDriverType,
        payoutSnapshot: {
          ...(snapshotResult.payoutSnapshot as unknown as Record<string, unknown>),
          vehicleChangeLegs: parent.childLegs.map((leg) => ({
            legIndex: leg.legIndex,
            payoutHoldStatus: leg.commercial?.payoutHoldStatus ?? 'NONE',
            odometerDistanceKm: leg.execution?.odometerDistanceKm ?? null,
            discrepancyPercent: leg.execution?.discrepancyPercent ?? null,
            hasExplanation: Boolean(leg.execution?.driverExplanation),
          })),
        } as unknown as Prisma.InputJsonValue,
        payoutStatus: isHeld ? ('DECIDED_BY_ADMIN' as const) : hasPositiveCredit ? ('CREDITED' as const) : ('NONE' as const),
        payoutCreditedAt: !isHeld && hasPositiveCredit ? input.completedAt : null,
      };

      await tx.trip.update({
        where: { id: parent.id },
        data: {
          status: 'CLOSED',
          closure: {
            upsert: {
              create: { outcome: 'COMPLETED', closedBy: 'DRIVER' },
              update: { outcome: 'COMPLETED', closedBy: 'DRIVER' },
            },
          },
          commercial: { upsert: { create: commercial, update: commercial } },
          execution: {
            upsert: {
              create: {
                completedAt: input.completedAt,
                endedAt: input.completedAt,
                odometerDistanceKm: totalOdometerKm,
              },
              update: {
                completedAt: input.completedAt,
                endedAt: input.completedAt,
                odometerDistanceKm: totalOdometerKm,
              },
            },
          },
        },
      });

      if (!isHeld && hasPositiveCredit) {
        await postTripEarning(
          tx,
          { id: parent.id, driverId: input.driverId },
          snapshotResult.walletCreditAmount,
          input.completedAt,
        );
      }
      if (parent.orderId) {
        await tx.order.update({ where: { id: parent.orderId }, data: { status: 'COMPLETED' } });
        if (parent.order?.companyId && (tx as any).companyCreditLimit?.findUnique) {
          const reservedAmt = parent.order.fare?.amount ?? snapshotResult.tripAmount ?? new Prisma.Decimal(0);
          const finalAmt = snapshotResult.tripAmount ?? parent.order.fare?.amount ?? new Prisma.Decimal(0);
          await convertReservedToUsedCredit(tx, parent.order.companyId, reservedAmt, finalAmt);
        }
      }

      const settled = await tx.trip.findFirst({
        where: { id: parent.id },
        include: ACTIVE_TRIP_INCLUDE,
      });
      return settled ? toTripRecord(settled) : null;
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
      return true;
    });
  }

  async createTripExpense(input: CreateTripExpenseInput): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: { id: input.tripId, driverId: input.driverId, status: 'ONGOING' },
        select: { id: true },
      });
      if (!trip) return false;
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
}
