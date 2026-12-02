import { PrismaClient } from '@prisma/client';
import { toLocalIsoDate } from '@/shared/utils/operating-hours.util.js';
import { AvailabilityDate, IDriverTripDatesRepository } from '../types/driver-availability.types.js';

const DRIVER_TIME_ZONE = 'Asia/Kolkata';

export class PrismaDriverAvailabilityRepository implements IDriverTripDatesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]> {
    const trips = await this.prisma.trip.findMany({
      where: { driverId, status: 'ASSIGNED' },
      orderBy: { scheduledAt: 'asc' },
      select: { scheduledAt: true },
    });
    return [...new Set(trips.map((trip) => toLocalIsoDate(trip.scheduledAt, DRIVER_TIME_ZONE)))];
  }
}
