import { PrismaClient } from '@prisma/client';
import { AvailabilityDate, IDriverTripDatesRepository } from '../types/driver-availability.types';

const DRIVER_TIME_ZONE = 'Asia/Kolkata';

export class PrismaDriverAvailabilityRepository implements IDriverTripDatesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]> {
    const dates = await this.prisma.$queryRaw<Array<{ date: string }>>`
      SELECT DISTINCT to_char(scheduled_at AT TIME ZONE ${DRIVER_TIME_ZONE}, 'FMYYYY-MM-DD') AS date
      FROM trips
      WHERE driver_id = ${driverId}::uuid AND status = 'ASSIGNED'
      ORDER BY date
    `;
    return dates.map(({ date }) => date);
  }
}
