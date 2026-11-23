import { PrismaClient, TripOdometerVerification, TripPayoutStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { DiscrepancyQueryDto } from '../types/trip-odometer.types.js';

export interface ITripOdometerRepository {
  findVerificationByTripId(tripId: string): Promise<TripOdometerVerification | null>;
  findTripById(tripId: string): Promise<{ id: string; driverId: string; status: string } | null>;
  upsertStartOdometer(
    tripId: string,
    readingKm: number,
    photoKey: string
  ): Promise<TripOdometerVerification>;
  updateEndOdometer(
    tripId: string,
    params: {
      endReadingKm: number;
      photoKey: string;
      odometerDistanceKm: number;
      gpsDistanceKm?: number;
      discrepancyPercent?: number;
      isDiscrepancyHeld: boolean;
    }
  ): Promise<TripOdometerVerification>;
  saveDriverExplanation(tripId: string, explanation: string): Promise<TripOdometerVerification>;
  listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (TripOdometerVerification & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
  }>;
  resolveDiscrepancy(
    tripId: string,
    params: {
      resolvedById: string;
      resolutionNote: string;
      resolvedAt: Date;
      adjustedDistanceKm?: number;
    }
  ): Promise<TripOdometerVerification>;
  updateTripCommercialPayoutStatus(tripId: string, status: TripPayoutStatus): Promise<void>;
}

export class TripOdometerRepository implements ITripOdometerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findVerificationByTripId(tripId: string): Promise<TripOdometerVerification | null> {
    return this.prisma.tripOdometerVerification.findUnique({
      where: { tripId },
    });
  }

  async findTripById(tripId: string): Promise<{ id: string; driverId: string; status: string } | null> {
    return this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, driverId: true, status: true },
    });
  }

  async upsertStartOdometer(
    tripId: string,
    readingKm: number,
    photoKey: string
  ): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.upsert({
      where: { tripId },
      create: {
        tripId,
        startOdometerReading: new Prisma.Decimal(readingKm),
        startOdometerPhotoKey: photoKey,
      },
      update: {
        startOdometerReading: new Prisma.Decimal(readingKm),
        startOdometerPhotoKey: photoKey,
      },
    });
  }

  async updateEndOdometer(
    tripId: string,
    params: {
      endReadingKm: number;
      photoKey: string;
      odometerDistanceKm: number;
      gpsDistanceKm?: number;
      discrepancyPercent?: number;
      isDiscrepancyHeld: boolean;
    }
  ): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.update({
      where: { tripId },
      data: {
        endOdometerReading: new Prisma.Decimal(params.endReadingKm),
        endOdometerPhotoKey: params.photoKey,
        odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
        gpsDistanceKm: params.gpsDistanceKm !== undefined ? new Prisma.Decimal(params.gpsDistanceKm) : null,
        discrepancyPercent:
          params.discrepancyPercent !== undefined ? new Prisma.Decimal(params.discrepancyPercent) : null,
        isDiscrepancyHeld: params.isDiscrepancyHeld,
      },
    });
  }

  async saveDriverExplanation(tripId: string, explanation: string): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.update({
      where: { tripId },
      data: {
        driverExplanation: explanation,
      },
    });
  }

  async listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (TripOdometerVerification & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.TripOdometerVerificationWhereInput = {
      ...(query.isDiscrepancyHeld !== undefined
        ? { isDiscrepancyHeld: query.isDiscrepancyHeld }
        : { isDiscrepancyHeld: true }),
    };

    const [items, total] = await Promise.all([
      this.prisma.tripOdometerVerification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          trip: {
            select: {
              id: true,
              code: true,
              company: true,
              driver: {
                select: {
                  id: true,
                  driverCode: true,
                  user: { select: { fullName: true, phone: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.tripOdometerVerification.count({ where }),
    ]);

    return { items, total };
  }

  async resolveDiscrepancy(
    tripId: string,
    params: {
      resolvedById: string;
      resolutionNote: string;
      resolvedAt: Date;
      adjustedDistanceKm?: number;
    }
  ): Promise<TripOdometerVerification> {
    return this.prisma.tripOdometerVerification.update({
      where: { tripId },
      data: {
        isDiscrepancyHeld: false,
        resolvedById: params.resolvedById,
        resolutionNote: params.resolutionNote,
        resolvedAt: params.resolvedAt,
        ...(params.adjustedDistanceKm !== undefined
          ? { odometerDistanceKm: new Prisma.Decimal(params.adjustedDistanceKm) }
          : {}),
      },
    });
  }

  async updateTripCommercialPayoutStatus(tripId: string, status: TripPayoutStatus): Promise<void> {
    await this.prisma.tripCommercial.updateMany({
      where: { tripId },
      data: {
        payoutStatus: status,
      },
    });
  }
}
