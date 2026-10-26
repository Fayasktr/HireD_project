import { PrismaClient } from '@prisma/client';
import { CreateDriverConcernDto, DriverConcern, DriverConcernReason, DriverConcernType, RaiseTripConcernDto, TripHistoryQuery } from '../types/driver-trips.types.js';
import { ConflictError } from '../../../shared/errors/app.error.js';

type DecimalLike = number | string | { toString(): string };

export interface TripRecord {
  id: string;
  code: string;
  driverId: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED';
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
  pendingStartSelfiePath: string | null;
  closeSelfiePath: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean>;
  setPendingStartSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean>;
  setCloseSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  createExpenseReceiptUpload(tripId: string, driverId: string, objectKey: string, contentType: string): Promise<void>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
  findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null>;
  createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern>;
  hasPendingConcernOfType(tripId: string, driverId: string, type: DriverConcernType): Promise<boolean>;
  findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null>;
  findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<any[]>;
  findHistoryDetailsById(tripId: string, driverId: string): Promise<any | null>;
}

export interface CreateTripExpenseInput {
  tripId: string;
  driverId: string;
  type: 'FUEL' | 'TOLL' | 'PARKING' | 'FOOD' | 'ACCOMMODATION';
  amount: number;
  description: string | null;
  receiptPath: string | null;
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
  selfiePath: string;
  completedAt: Date;
  location?: { latitude: number; longitude: number } | null;
  /** Closure metadata decided by the service layer (not hardcoded in the repo). */
  outcome: 'COMPLETED';
  closedBy: 'DRIVER';
  payoutStatus: 'NONE';
}

export class PrismaDriverTripsRepository implements IDriverTripsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByDriverId(driverId: string): Promise<TripRecord[]> {
    const db = this.prisma as any;
    const trips = await db.trip.findMany({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
      orderBy: [
        { status: 'desc' },
        { scheduledAt: 'asc' },
      ],
      include: {
        concerns: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    return trips.map(({ concerns, ...trip }: any) => ({
      ...trip,
      latestConcern: concerns[0] ? this.toDriverConcern(concerns[0]) : null,
    }));
  }

  async findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null> {
    const db = this.prisma as any;
    return db.trip.findFirst({ where: { id: tripId, driverId } });
  }

  async findById(tripId: string): Promise<Pick<TripRecord, 'id' | 'driverId' | 'status'> | null> {
    const db = this.prisma as any;
    return db.trip.findUnique({ where: { id: tripId }, select: { id: true, driverId: true, status: true } });
  }

  async findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<any[]> {
    const db = this.prisma as any;
    const resolvedConcernStatuses = ['APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN'];
    const where: any = {
      driverId,
      status: { in: ['CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED'] },
      endedAt: { not: null, ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) },
    };
    if (query.filter === 'completed') where.outcome = 'COMPLETED';
    if (query.filter === 'issues') {
      where.OR = [
        { concerns: { some: { status: { in: resolvedConcernStatuses } } } },
        { outcome: { in: ['CLOSED_BY_ADMIN', 'MISSED', 'CANCELLED'] } },
      ];
    }
    if (query.cursor) {
      const cursorExists = await db.trip.findFirst({ where: { ...where, id: query.cursor }, select: { id: true } });
      if (!cursorExists) return [];
    }
    return db.trip.findMany({
      where,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      take: query.limit + 1,
      orderBy: [{ endedAt: 'desc' }, { id: 'desc' }],
      include: {
        concerns: { where: { status: { in: resolvedConcernStatuses } }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
  }

  async findHistoryDetailsById(tripId: string, driverId: string): Promise<any | null> {
    const db = this.prisma as any;
    return db.trip.findFirst({
      where: { id: tripId, driverId, status: { in: ['CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED'] }, endedAt: { not: null } },
      include: {
        expenses: { orderBy: { createdAt: 'asc' } },
        concerns: { where: { status: { in: ['APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN'] } }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
  }

  async createDriverConcern(tripId: string, driverId: string, concern: CreateDriverConcernDto): Promise<DriverConcern> {
    const db = this.prisma as any;
    const expectedTripStatus = concern.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING';

    return db.$transaction(async (tx: any) => {
      // These Trip fields remain the lightweight projection used by the existing
      // telemetry API. Keep them in the same transaction as the Concern audit record.
      const updatedTrip = await tx.trip.updateMany({
        where: { id: tripId, driverId, status: expectedTripStatus },
        data: {
          concernPending: true,
          concernReason: this.toTripConcernReason(concern.reason),
          concernDescription: concern.description,
          concernRaisedAt: new Date(),
        },
      });
      if (updatedTrip.count !== 1) {
        throw new ConflictError('Trip is no longer in a state that permits this concern');
      }

      const created = await tx.concern.create({
        data: {
          tripId, driverId, type: concern.type, reason: concern.reason, description: concern.description,
          latitude: concern.location?.latitude ?? null, longitude: concern.location?.longitude ?? null,
        },
      });
      return this.toDriverConcern(created);
    });
  }

  async hasPendingConcernOfType(tripId: string, driverId: string, type: DriverConcernType): Promise<boolean> {
    const db = this.prisma as any;
    const concern = await db.concern.findFirst({
      where: { tripId, driverId, type, status: 'PENDING_REVIEW' },
      select: { id: true },
    });
    return concern !== null;
  }

  async findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null> {
    const db = this.prisma as any;
    const record = await db.concern.findFirst({
      where: { id: concernId, driverId },
    });
    return record ? this.toDriverConcern(record) : null;
  }

  private toDriverConcern(record: any): DriverConcern {
    return {
      id: record.id, tripId: record.tripId, type: record.type, reason: record.reason,
      description: record.description, status: record.status, remark: record.remark,
      createdAt: record.createdAt.toISOString(),
      location: record.latitude === null || record.longitude === null ? null : { latitude: Number(record.latitude), longitude: Number(record.longitude) },
    };
  }

  private toTripConcernReason(reason: DriverConcernReason): string {
    const legacyReasons: Record<DriverConcernReason, string> = {
      SCHEDULE_CONFLICT: 'scheduleConflict',
      FAMILY_EMERGENCY: 'familyEmergency',
      VEHICLE_ISSUE: 'vehicleIssue',
      UNABLE_TO_REACH_PICKUP: 'unableToReachPickup',
      ACCIDENT: 'accident',
      FLAT_TIRE: 'flatTire',
      VEHICLE_BREAKDOWN: 'vehicleBreakdown',
      MEDICAL_EMERGENCY: 'medicalEmergency',
      POLICE_ISSUE: 'policeIssue',
      OTHER: 'other',
    };
    return legacyReasons[reason];
  }

  async markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean> {
    const db = this.prisma as any;
    const result = await db.trip.updateMany({
      where: { id: tripId, driverId, status: 'ASSIGNED' },
      data: {
        concernPending: true,
        concernReason: concern.reason,
        concernDescription: concern.description,
        concernRaisedAt: new Date(),
      },
    });
    return result.count === 1;
  }

  async setPendingStartSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean> {
    const db = this.prisma as any;
    const result = await db.trip.updateMany({
      where: { id: tripId, driverId, status: 'ASSIGNED' },
      data: { pendingStartSelfiePath: objectKey },
    });
    return result.count === 1;
  }

  async setCloseSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean> {
    const db = this.prisma as any;
    const result = await db.trip.updateMany({
      where: { id: tripId, driverId, status: 'ONGOING' },
      data: { closeSelfiePath: objectKey },
    });
    return result.count === 1;
  }

  async startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null> {
    const db = this.prisma as any;
    return db.$transaction(async (tx: any) => {
      const result = await tx.trip.updateMany({
        where: {
          id: input.tripId,
          driverId: input.driverId,
          status: 'ASSIGNED',
          pendingStartSelfiePath: input.selfiePath,
          scheduledAt: { lte: input.startedAt },
        },
        data: {
          status: 'ONGOING',
          pendingStartSelfiePath: null,
          startSelfiePath: input.selfiePath,
          startLatitude: input.location?.latitude ?? null,
          startLongitude: input.location?.longitude ?? null,
          startedAt: input.startedAt,
        },
      });
      if (result.count !== 1) return null;
      return tx.trip.findFirst({ where: { id: input.tripId, driverId: input.driverId } });
    });
  }

  async closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null> {
    const db = this.prisma as any;
    return db.$transaction(async (tx: any) => {
      const result = await tx.trip.updateMany({
        where: {
          id: input.tripId,
          driverId: input.driverId,
          status: 'ONGOING',
          dropOtp: input.otp,
          closeSelfiePath: input.selfiePath,
        },
        data: {
          status: 'CLOSED',
          endLatitude: input.location?.latitude ?? null,
          endLongitude: input.location?.longitude ?? null,
          completedAt: input.completedAt,
          endedAt: input.completedAt,
          outcome: input.outcome,
          closedBy: input.closedBy,
          payoutStatus: input.payoutStatus,
        },
      });
      if (result.count !== 1) return null;
      const closedTrip = await tx.trip.findFirst({ where: { id: input.tripId, driverId: input.driverId } });
      if (closedTrip?.orderId) {
        await tx.order.update({
          where: { id: closedTrip.orderId },
          data: { status: 'COMPLETED' },
        });
      }
      return closedTrip;
    });
  }

  async createExpenseReceiptUpload(tripId: string, driverId: string, objectKey: string, contentType: string): Promise<void> {
    const db = this.prisma as any;
    await db.tripExpenseReceiptUpload.create({ data: { tripId, driverId, objectKey, contentType } });
  }

  async createTripExpense(input: CreateTripExpenseInput): Promise<boolean> {
    const db = this.prisma as any;
    return db.$transaction(async (tx: any) => {
      const trip = await tx.trip.findFirst({ where: { id: input.tripId, driverId: input.driverId, status: 'ONGOING' } });
      if (!trip) return false;
      if (input.receiptPath) {
        const receipt = await tx.tripExpenseReceiptUpload.updateMany({
          where: { tripId: input.tripId, driverId: input.driverId, objectKey: input.receiptPath, consumedAt: null },
          data: { consumedAt: new Date() },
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
}
