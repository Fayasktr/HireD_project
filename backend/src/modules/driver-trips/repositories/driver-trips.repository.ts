import { Prisma, PrismaClient } from '@prisma/client';
import { postTripEarning } from '../../financial-ledger/repositories/ledger-posting.repository.js';
import { CreateDriverConcernDto, DriverConcern, DriverConcernReason, RaiseTripConcernDto, TripConcernReason, TripHistoryQuery } from '../types/driver-trips.types.js';
import { BadRequestError, ConflictError } from '../../../shared/errors/app.error.js';

type DecimalLike = number | string | { toString(): string };

export interface TripRecord {
  id: string;
  code: string;
  orderId?: string | null;
  driverId: string;
  status: string;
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
  closeSelfiePath: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean>;
  setCloseSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
  findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null>;
  createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern>;
  hasPendingConcernOfType(tripId: string, driverId: string, type: DriverConcern['type']): Promise<boolean>;
  findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null>;
  findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]>;
  findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null>;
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
  selfiePath: string;
  startedAt: Date;
  location?: { latitude: number; longitude: number } | null;
}

export interface CloseOngoingTripInput {
  tripId: string;
  driverId: string;
  otp: string;
  confirmZeroExpenses?: boolean;
  selfiePath: string;
  completedAt: Date;
  location?: { latitude: number; longitude: number } | null;
  /** Closure metadata decided by the service layer (not hardcoded in the repo). */
  outcome: 'COMPLETED';
  closedBy: 'DRIVER';
  payoutStatus: 'CREDITED';
}

/** Flat projection used by history mappers (mirrors pre-normalization Trip columns). */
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
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    remark: string | null;
    createdAt: Date;
    updatedAt?: Date | null;
  }>;
}

export interface HistoryTripDetailsRecord extends HistoryTripRecord {
  startedAt: Date | null;
  closedBy: string | null;
  closureNote: string | null;
  closureNotedAt: Date | null;
  expenses: Array<{
    id: string;
    type: string;
    amount: DecimalLike;
    description: string | null;
    receiptPath: string | null;
  }>;
}

const ACTIVE_TRIP_INCLUDE = {
  route: true,
  contact: true,
  execution: true,
  closure: true,
  commercial: true,
  concerns: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
};

const HISTORY_CONCERN_STATUSES = ['APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN'] as const;

export class PrismaDriverTripsRepository implements IDriverTripsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByDriverId(driverId: string): Promise<TripRecord[]> {
    const trips = await this.prisma.trip.findMany({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
      orderBy: [
        { status: 'desc' },
        { scheduledAt: 'asc' },
      ],
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trips.map((trip) => this.toTripRecord(trip));
  }

  async findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, driverId },
      include: ACTIVE_TRIP_INCLUDE,
    });
    return trip ? this.toTripRecord(trip) : null;
  }

  async findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null> {
    return this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, driverId: true, status: true },
    });
  }

  async findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]> {
    const where = this.buildHistoryWhere(driverId, query);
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
      include: {
        route: true,
        execution: true,
        closure: true,
        commercial: true,
        concerns: {
          where: { status: { in: [...HISTORY_CONCERN_STATUSES] } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    return trips.map((trip) => this.toHistoryTripRecord(trip));
  }

  async findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null> {
    const trip = await this.prisma.trip.findFirst({
      where: {
        id: tripId,
        driverId,
        status: { in: ['CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED'] },
        execution: { endedAt: { not: null } },
      },
      include: {
        route: true,
        execution: true,
        closure: true,
        commercial: true,
        expenses: { orderBy: { createdAt: 'asc' } },
        concerns: {
          where: { status: { in: [...HISTORY_CONCERN_STATUSES] } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    return trip ? this.toHistoryTripDetailsRecord(trip) : null;
  }

  async createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern> {
    const expectedTripStatus = concern.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING';

    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: { id: tripId, driverId, status: expectedTripStatus },
        select: { id: true },
      });
      if (!trip) {
        throw new ConflictError('Trip is no longer in a state that permits this concern');
      }

      const created = await tx.concern.create({
        data: {
          tripId,
          driverId,
          type: concern.type,
          reason: concern.reason,
          description: concern.description,
          latitude: concern.location?.latitude ?? null,
          longitude: concern.location?.longitude ?? null,
        },
      });
      return this.toDriverConcern(created);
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
    const record = await this.prisma.concern.findFirst({
      where: { id: concernId, driverId },
    });
    return record ? this.toDriverConcern(record) : null;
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
          tripId,
          driverId,
          type: 'PRE_TRIP',
          reason: this.fromLegacyTripConcernReason(concern.reason),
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
          scheduledAt: { lte: input.startedAt },
        },
        select: { id: true, orderId: true },
      });
      if (!trip) return null;

      const startedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: 'ONGOING',
          execution: {
            upsert: {
              create: {
                startSelfiePath: input.selfiePath,
                startLatitude: input.location?.latitude ?? null,
                startLongitude: input.location?.longitude ?? null,
                startedAt: input.startedAt,
              },
              update: {
                startSelfiePath: input.selfiePath,
                startLatitude: input.location?.latitude ?? null,
                startLongitude: input.location?.longitude ?? null,
                startedAt: input.startedAt,
              },
            },
          },
        },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (trip.orderId) {
        await tx.order.update({
          where: { id: trip.orderId },
          data: { status: 'ONGOING' },
        });
      }
      return this.toTripRecord(startedTrip);
    });
  }

  async closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findFirst({
        where: {
          id: input.tripId,
          driverId: input.driverId,
          status: 'ONGOING',
          execution: {
            dropOtp: input.otp,
            closeSelfiePath: input.selfiePath,
          },
        },
        select: { id: true, orderId: true, commercial: true, expenses: { select: { id: true }, take: 1 }, order: { select: { fare: { select: { amount: true } }, company: { select: { driverSplitPercent: true, companySplitPercent: true } } } } },
      });
      if (!trip) return null;
      if (!input.confirmZeroExpenses && trip.expenses.length === 0) {
        throw new BadRequestError('Add trip expenses or confirm there are no expenses before closing the trip');
      }

      const claimed = await tx.trip.updateMany({
        where: { id: trip.id, driverId: input.driverId, status: 'ONGOING', execution: { dropOtp: input.otp, closeSelfiePath: input.selfiePath }, ...(!input.confirmZeroExpenses ? { expenses: { some: {} } } : {}) },
        data: { status: 'CLOSED' },
      });
      if (claimed.count !== 1) return null;

      const amount = trip.commercial?.tripAmount ?? trip.order?.fare?.amount;
      const company = trip.order?.company;
      if (trip.commercial?.payoutBatchId || (trip.commercial?.payoutStatus && trip.commercial.payoutStatus !== 'NONE')) {
        throw new ConflictError('Trip payout has already been processed');
      }
      const credit = trip.commercial?.walletCreditAmount != null
        ? new Prisma.Decimal(trip.commercial.walletCreditAmount)
        : (amount != null && company ? new Prisma.Decimal(amount).mul(company.driverSplitPercent).div(100).toDecimalPlaces(2) : null);
      const commercial = credit?.greaterThan(0) ? {
        tripAmount: trip.commercial?.tripAmount ?? amount,
        driverSplitPercent: trip.commercial?.driverSplitPercent ?? company?.driverSplitPercent,
        companySplitPercent: trip.commercial?.companySplitPercent ?? company?.companySplitPercent,
        walletCreditAmount: credit,
        companyShareAmount: trip.commercial?.companyShareAmount ?? (amount != null ? new Prisma.Decimal(amount).minus(credit) : null),
        payoutStatus: input.payoutStatus,
        payoutCreditedAt: input.completedAt,
      } : { payoutStatus: 'NONE' as const };

      const closedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: 'CLOSED',
          execution: {
            upsert: {
              create: {
                dropOtp: input.otp,
                closeSelfiePath: input.selfiePath,
                endLatitude: input.location?.latitude ?? null,
                endLongitude: input.location?.longitude ?? null,
                completedAt: input.completedAt,
                endedAt: input.completedAt,
              },
              update: {
                endLatitude: input.location?.latitude ?? null,
                endLongitude: input.location?.longitude ?? null,
                completedAt: input.completedAt,
                endedAt: input.completedAt,
              },
            },
          },
          closure: {
            upsert: {
              create: {
                outcome: input.outcome,
                closedBy: input.closedBy,
              },
              update: {
                outcome: input.outcome,
                closedBy: input.closedBy,
              },
            },
          },
          commercial: {
            upsert: {
              create: commercial,
              update: commercial,
            },
          },
        },
        include: ACTIVE_TRIP_INCLUDE,
      });

      if (credit?.greaterThan(0)) {
        await postTripEarning(tx, { id: trip.id, driverId: input.driverId }, credit, input.completedAt);
      }

      if (trip.orderId) {
        await tx.order.update({
          where: { id: trip.orderId },
          data: { status: 'COMPLETED' },
        });
      }
      return this.toTripRecord(closedTrip);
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
            tripId: input.tripId,
            driverId: input.driverId,
            objectKey: input.receiptPath,
            contentType: input.receiptContentType ?? 'application/octet-stream',
            consumedAt: new Date(),
          }],
          skipDuplicates: true,
        });
        if (receipt.count !== 1) return false;
      }
      await tx.tripExpense.create({
        data: {
          tripId: input.tripId,
          driverId: input.driverId,
          type: input.type,
          amount: input.amount,
          description: input.description,
          receiptPath: input.receiptPath,
        },
      });
      return true;
    });
  }

  private buildHistoryWhere(driverId: string, query: TripHistoryQuery): Record<string, unknown> {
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

  private toTripRecord(trip: any): TripRecord {
    const route = trip.route ?? {};
    const contact = trip.contact ?? {};
    const execution = trip.execution ?? {};
    const commercial = trip.commercial ?? {};
    const latestConcern = trip.concerns?.[0] ? this.toDriverConcern(trip.concerns[0]) : null;

    return {
      id: trip.id,
      code: trip.code,
      orderId: trip.orderId ?? null,
      driverId: trip.driverId,
      status: trip.status,
      scheduledAt: trip.scheduledAt,
      pickupLatitude: route.pickupLatitude ?? 0,
      pickupLongitude: route.pickupLongitude ?? 0,
      destinationLatitude: route.destinationLatitude ?? 0,
      destinationLongitude: route.destinationLongitude ?? 0,
      pickupAddress: route.pickupAddress ?? '',
      dropAddress: route.dropAddress ?? '',
      routeShortLabel: route.routeShortLabel ?? null,
      company: trip.company,
      vehicleNeeded: route.vehicleNeeded ?? '',
      distanceKm: route.distanceKm ?? 0,
      etaMinutes: route.etaMinutes ?? 0,
      contactName: contact.contactName ?? '',
      contactPhone: contact.contactPhone ?? '',
      contactCompanyLabel: contact.contactCompanyLabel ?? '',
      notes: trip.notes ?? null,
      concernPending: latestConcern?.status === 'PENDING_REVIEW',
      latestConcern,
      dropOtp: execution.dropOtp ?? null,
      closeSelfiePath: execution.closeSelfiePath ?? null,
      startedAt: execution.startedAt ?? null,
      completedAt: execution.completedAt ?? null,
      walletCreditAmount: commercial.walletCreditAmount ?? null,
    };
  }

  private toHistoryTripRecord(trip: any): HistoryTripRecord {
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

  private toHistoryTripDetailsRecord(trip: any): HistoryTripDetailsRecord {
    const closure = trip.closure ?? {};
    const execution = trip.execution ?? {};
    return {
      ...this.toHistoryTripRecord(trip),
      startedAt: execution.startedAt ?? null,
      closedBy: closure.closedBy ?? null,
      closureNote: closure.closureNote ?? null,
      closureNotedAt: closure.closureNotedAt ?? null,
      expenses: trip.expenses ?? [],
    };
  }

  private toDriverConcern(record: any): DriverConcern {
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

  private fromLegacyTripConcernReason(reason: TripConcernReason): DriverConcernReason {
    const map: Record<TripConcernReason, DriverConcernReason> = {
      scheduleConflict: 'SCHEDULE_CONFLICT',
      familyEmergency: 'FAMILY_EMERGENCY',
      vehicleIssue: 'VEHICLE_ISSUE',
      unableToReachPickup: 'UNABLE_TO_REACH_PICKUP',
      other: 'OTHER',
    };
    return map[reason];
  }
}
