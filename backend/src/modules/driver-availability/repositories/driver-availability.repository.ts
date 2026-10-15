import { PrismaClient } from '@prisma/client';
import { IDriverAvailabilityRepository, AvailabilityDate } from '../types/driver-availability.types.js';

function toDate(value: AvailabilityDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function toIsoDate(value: Date): AvailabilityDate {
  return value.toISOString().slice(0, 10);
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

  async findTripAssignedDates(_driverId: string): Promise<AvailabilityDate[]> {
    // Trip persistence is not part of the current backend schema. Keeping this
    // lookup in the repository makes the conflict rule enforceable when trips
    // are mounted without coupling availability to a future trip implementation.
    return [];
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
