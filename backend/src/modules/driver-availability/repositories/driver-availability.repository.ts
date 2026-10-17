import { PrismaClient } from '@prisma/client';
import { IDriverAvailabilityRepository, AvailabilityDate } from '../types/driver-availability.types.js';

const DRIVER_TIME_ZONE = 'Asia/Kolkata';

function toDate(value: AvailabilityDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function toIsoDate(value: Date): AvailabilityDate {
  return value.toISOString().slice(0, 10);
}

function toDriverCalendarDate(value: Date): AvailabilityDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DRIVER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const part = (type: 'year' | 'month' | 'day'): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export class PrismaDriverAvailabilityRepository implements IDriverAvailabilityRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private get db(): any { return this.prisma as any; }

  async findDriver(driverId: string): Promise<{ id: string; driverCode: string } | null> {
    return this.db.driver.findUnique({ where: { id: driverId }, select: { id: true, driverCode: true } });
  }

  async findUnavailableDates(driverId: string): Promise<AvailabilityDate[]> {
    const rows = await this.db.driverAvailability.findMany({ where: { driverId }, orderBy: { unavailableDate: 'asc' }, select: { unavailableDate: true } });
    return rows.map((row: { unavailableDate: Date }) => toIsoDate(row.unavailableDate));
  }

  async findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]> {
    const trips: Array<{ scheduledAt: Date }> = await this.db.trip.findMany({
      where: { driverId, status: 'ASSIGNED' },
      orderBy: { scheduledAt: 'asc' },
      select: { scheduledAt: true },
    });
    return [...new Set(trips.map((trip: { scheduledAt: Date }) => toDriverCalendarDate(trip.scheduledAt)))];
  }

  async replaceUnavailableDates(driverId: string, dates: AvailabilityDate[]): Promise<void> {
    await this.db.$transaction(async (tx: any) => {
      await tx.driverAvailability.deleteMany({ where: { driverId } });
      if (dates.length > 0) {
        await tx.driverAvailability.createMany({ data: dates.map((date) => ({ driverId, unavailableDate: toDate(date) })) });
      }
    });
  }

  async removeUnavailableDate(driverId: string, date: AvailabilityDate): Promise<void> {
    await this.db.driverAvailability.deleteMany({ where: { driverId, unavailableDate: toDate(date) } });
  }
}
