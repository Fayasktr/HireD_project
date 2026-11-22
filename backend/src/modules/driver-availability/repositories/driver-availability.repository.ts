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

  async addUnavailableDate(driverId: string, date: AvailabilityDate): Promise<void> {
    await this.db.driverAvailability.upsert({
      where: {
        driverId_unavailableDate: {
          driverId,
          unavailableDate: toDate(date),
        },
      },
      update: {},
      create: {
        driverId,
        unavailableDate: toDate(date),
      },
    });
  }

  async createLeaveRequest(input: {
    driverId: string;
    date: Date;
    reason?: string;
    slaExpiresAt: Date;
  }) {
    return this.db.driverLeaveRequest.create({
      data: {
        driverId: input.driverId,
        date: input.date,
        reason: input.reason,
        status: 'PENDING',
        slaExpiresAt: input.slaExpiresAt,
      },
    });
  }

  async findPendingLeaveRequest(driverId: string, date: Date) {
    return this.db.driverLeaveRequest.findFirst({
      where: {
        driverId,
        date,
        status: 'PENDING',
      },
    });
  }

  async deletePendingLeaveRequest(driverId: string, date: Date): Promise<void> {
    await this.db.driverLeaveRequest.deleteMany({
      where: {
        driverId,
        date,
        status: 'PENDING',
      },
    });
  }

  async findLeaveRequestById(id: string) {
    return this.db.driverLeaveRequest.findUnique({
      where: { id },
      include: {
        driver: { select: { driverCode: true } },
      },
    });
  }

  async findAndCountLeaveRequests(query: {
    page: number;
    limit: number;
    status?: any;
    driverId?: string;
    date?: string;
  }) {
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.driverId) where.driverId = query.driverId;
    if (query.date) where.date = toDate(query.date);

    const [items, total] = await this.db.$transaction([
      this.db.driverLeaveRequest.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          driver: { select: { driverCode: true } },
        },
      }),
      this.db.driverLeaveRequest.count({ where }),
    ]);

    return { items, total };
  }

  async decideLeaveRequest(
    id: string,
    reviewedById: string,
    status: any,
    rejectionReason?: string
  ) {
    return this.db.driverLeaveRequest.update({
      where: { id },
      data: {
        status,
        reviewedById,
        rejectionReason: status === 'REJECTED' ? rejectionReason : null,
        reviewedAt: new Date(),
      },
      include: {
        driver: { select: { driverCode: true } },
      },
    });
  }
}
