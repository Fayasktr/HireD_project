import { PrismaClient } from '@prisma/client';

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
  startedAt: Date | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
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
}
