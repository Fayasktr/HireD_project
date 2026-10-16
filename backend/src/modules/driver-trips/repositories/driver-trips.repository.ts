import { PrismaClient } from '@prisma/client';
import { RaiseTripConcernDto } from '../types/driver-trips.types.js';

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
  dropOtp?: string | null;
  pendingStartSelfiePath: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  markConcernPending(tripId: string, driverId: string, concern: RaiseTripConcernDto): Promise<boolean>;
  setPendingStartSelfiePath(tripId: string, driverId: string, objectKey: string): Promise<boolean>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  createExpenseReceiptUpload(tripId: string, driverId: string, objectKey: string, contentType: string): Promise<void>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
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
  clientTimestamp: Date;
  startedAt: Date;
  location?: { latitude: number; longitude: number } | null;
}

export interface CloseOngoingTripInput {
  tripId: string;
  driverId: string;
  otp: string;
  completedAt: Date;
}

export class PrismaDriverTripsRepository implements IDriverTripsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByDriverId(driverId: string): Promise<TripRecord[]> {
    const db = this.prisma as any;
    return db.trip.findMany({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
      orderBy: [
        { status: 'desc' },
        { scheduledAt: 'asc' },
      ],
    });
  }

  async findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null> {
    const db = this.prisma as any;
    return db.trip.findFirst({ where: { id: tripId, driverId } });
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
          startClientTimestamp: input.clientTimestamp,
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
        },
        data: { status: 'CLOSED', completedAt: input.completedAt },
      });
      if (result.count !== 1) return null;
      return tx.trip.findFirst({ where: { id: input.tripId, driverId: input.driverId } });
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
