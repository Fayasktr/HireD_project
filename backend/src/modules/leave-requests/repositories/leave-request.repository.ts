import {
  AdminRole,
  AvailabilityResponseStatus,
  DriverStatus,
  LeaveRequestStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { BadRequestError } from '@shared/errors/app.error';
import { toUtcDateOnly } from '@shared/utils/operating-hours.util';
import {
  FirstWeekAvailabilityEntryDto,
  ILeaveRequestRepository,
  LeaveRequestRecord,
  PromptCandidate,
} from '../types/leave-request.types';

const leaveRequestInclude = {
  driver: {
    select: {
      id: true,
      driverCode: true,
      regionId: true,
      zone: true,
      user: { select: { fullName: true, phone: true } },
    },
  },
} satisfies Prisma.LeaveRequestInclude;

type LeaveRequestWithDriver = Prisma.LeaveRequestGetPayload<{
  include: typeof leaveRequestInclude;
}>;

function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function mapRecord(row: LeaveRequestWithDriver): LeaveRequestRecord {
  return {
    id: row.id,
    driverId: row.driverId,
    forDate: toIsoDate(row.forDate),
    responseStatus: row.responseStatus,
    requestStatus: row.requestStatus,
    reason: row.reason,
    reviewedByAdminId: row.reviewedByAdminId,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewReason: row.reviewReason,
    promptSentAt: row.promptSentAt ? row.promptSentAt.toISOString() : null,
    escalatedAt: row.escalatedAt ? row.escalatedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    driver: row.driver
      ? {
          id: row.driver.id,
          driverCode: row.driver.driverCode,
          fullName: row.driver.user?.fullName ?? '',
          phone: row.driver.user?.phone ?? '',
          regionId: row.driver.regionId ?? null,
          zone: row.driver.zone ?? null,
        }
      : undefined,
  };
}

export class PrismaLeaveRequestRepository implements ILeaveRequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findDriverIdentity(driverId: string) {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        status: true,
        regionId: true,
        user: { select: { fullName: true } },
      },
    });
    if (!driver) return null;
    return {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.user?.fullName ?? '',
      status: driver.status,
      regionId: driver.regionId ?? null,
    };
  }

  async findByDriverAndDate(driverId: string, forDate: string): Promise<LeaveRequestRecord | null> {
    const row = await this.prisma.leaveRequest.findUnique({
      where: { driverId_forDate: { driverId, forDate: toUtcDateOnly(forDate) } },
      include: leaveRequestInclude,
    });
    return row ? mapRecord(row) : null;
  }

  async findById(id: string): Promise<LeaveRequestRecord | null> {
    const row = await this.prisma.leaveRequest.findUnique({
      where: { id },
      include: leaveRequestInclude,
    });
    return row ? mapRecord(row) : null;
  }

  async findDriverCalendarRows(driverId: string, fromDate: string, checkInDate: string) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: {
        driverId,
        forDate: { gte: toUtcDateOnly(fromDate) },
        OR: [
          { forDate: toUtcDateOnly(checkInDate) },
          { responseStatus: AvailabilityResponseStatus.NO },
        ],
      },
      orderBy: { forDate: 'asc' },
      select: { forDate: true, responseStatus: true, requestStatus: true, promptSentAt: true },
    });
    return rows.map((row) => ({
      ...row,
      forDate: toIsoDate(row.forDate),
      promptSentAt: row.promptSentAt?.toISOString() ?? null,
    }));
  }

  async upsertDriverAvailable(driverId: string, forDate: string): Promise<LeaveRequestRecord> {
    const dateVal = toUtcDateOnly(forDate);
    const row = await this.prisma.leaveRequest.upsert({
      where: { driverId_forDate: { driverId, forDate: dateVal } },
      create: {
        driverId,
        forDate: dateVal,
        responseStatus: AvailabilityResponseStatus.YES,
        requestStatus: LeaveRequestStatus.APPROVED,
      },
      update: {
        responseStatus: AvailabilityResponseStatus.YES,
        requestStatus: LeaveRequestStatus.APPROVED,
      },
      include: leaveRequestInclude,
    });
    return mapRecord(row);
  }

  async upsertDriverLeaveRequest(
    driverId: string,
    forDate: string,
    submittedAt: Date,
    reason?: string,
  ): Promise<{ record: LeaveRequestRecord; submitted: boolean }> {
    const dateVal = toUtcDateOnly(forDate);
    const request = {
      responseStatus: AvailabilityResponseStatus.NO,
      requestStatus: LeaveRequestStatus.PENDING,
      reason: reason ?? null,
      // A seeded availability row can predate the actual leave request.
      createdAt: submittedAt,
    };

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.leaveRequest.createMany({
        data: { driverId, forDate: dateVal, ...request },
        skipDuplicates: true,
      });
      const updated = created.count === 0 ? await tx.leaveRequest.updateMany({
        where: {
          driverId,
          forDate: dateVal,
          NOT: {
            responseStatus: AvailabilityResponseStatus.NO,
            requestStatus: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED] },
          },
        },
        data: {
          ...request,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          escalatedAt: null,
        },
      }) : null;
      const row = await tx.leaveRequest.findUniqueOrThrow({
        where: { driverId_forDate: { driverId, forDate: dateVal } },
        include: leaveRequestInclude,
      });
      return { record: mapRecord(row), submitted: created.count > 0 || updated?.count === 1 };
    });
  }

  async upsertFirstWeekAvailability(
    driverId: string,
    adminId: string,
    entries: FirstWeekAvailabilityEntryDto[],
    now: Date,
  ): Promise<LeaveRequestRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      const dates = entries.map((e) => toUtcDateOnly(e.forDate));
      const existingPending = await tx.leaveRequest.findMany({
        where: {
          driverId,
          forDate: { in: dates },
          responseStatus: AvailabilityResponseStatus.NO,
          requestStatus: LeaveRequestStatus.PENDING,
        },
        select: { forDate: true },
      });

      if (existingPending.length > 0) {
        const conflictDate = toIsoDate(existingPending[0].forDate);
        throw new BadRequestError(
          `Cannot overwrite pending leave request on ${conflictDate}; review it first`,
        );
      }

      const results: LeaveRequestRecord[] = [];
      for (const entry of entries) {
        const dateVal = toUtcDateOnly(entry.forDate);
        const responseStatus = entry.available
          ? AvailabilityResponseStatus.YES
          : AvailabilityResponseStatus.NO;
        // Option B: available days stay promptSentAt=null so 6 PM check-in fires; off days skip prompt
        const promptSentAt = entry.available ? null : now;

        const row = await tx.leaveRequest.upsert({
          where: { driverId_forDate: { driverId, forDate: dateVal } },
          create: {
            driverId,
            forDate: dateVal,
            responseStatus,
            requestStatus: LeaveRequestStatus.APPROVED,
            reviewedByAdminId: adminId,
            reviewedAt: now,
            promptSentAt,
          },
          update: {
            responseStatus,
            requestStatus: LeaveRequestStatus.APPROVED,
            reviewedByAdminId: adminId,
            reviewedAt: now,
            promptSentAt,
          },
          include: leaveRequestInclude,
        });
        results.push(mapRecord(row));
      }

      return results;
    });
  }

  async findLeaveRequests(filter: {
    regionIds?: string[];
    status?: LeaveRequestStatus;
    forDate?: string;
    driverId?: string;
    escalatedOnly?: boolean;
    skip: number;
    take: number;
  }): Promise<{ items: LeaveRequestRecord[]; total: number }> {
    const where: Prisma.LeaveRequestWhereInput = {
      responseStatus: AvailabilityResponseStatus.NO,
    };

    if (filter.status) {
      where.requestStatus = filter.status;
    }
    if (filter.forDate) {
      where.forDate = toUtcDateOnly(filter.forDate);
    }
    if (filter.driverId) {
      where.driverId = filter.driverId;
    }
    if (filter.escalatedOnly) {
      where.escalatedAt = { not: null };
    }
    if (filter.regionIds !== undefined) {
      where.driver = { regionId: { in: filter.regionIds } };
    }

    const [rows, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        orderBy: [{ escalatedAt: 'desc' }, { createdAt: 'desc' }],
        skip: filter.skip,
        take: filter.take,
        include: leaveRequestInclude,
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return { items: rows.map(mapRecord), total };
  }

  async reviewLeaveRequest(
    id: string,
    input: {
      requestStatus: LeaveRequestStatus;
      reviewedByAdminId: string;
      reviewedAt: Date;
      reviewReason?: string;
    },
  ): Promise<LeaveRequestRecord> {
    const row = await this.prisma.leaveRequest.update({
      where: { id },
      data: {
        requestStatus: input.requestStatus,
        reviewedByAdminId: input.reviewedByAdminId,
        reviewedAt: input.reviewedAt,
        reviewReason: input.reviewReason ?? null,
      },
      include: leaveRequestInclude,
    });
    return mapRecord(row);
  }

  async seedEveningPromptsForDate(
    forDate: string,
  ): Promise<{ seededCount: number; candidates: PromptCandidate[] }> {
    const dateVal = toUtcDateOnly(forDate);
    const driversMissingPrompt = await this.prisma.driver.findMany({
      where: {
        status: DriverStatus.ACTIVE,
        leaveRequests: { none: { forDate: dateVal } },
      },
      select: { id: true },
    });

    const seededCount = driversMissingPrompt.length === 0 ? 0 : (await this.prisma.leaveRequest.createMany({
      data: driversMissingPrompt.map(({ id: driverId }) => ({
        driverId,
        forDate: dateVal,
        responseStatus: AvailabilityResponseStatus.NOT_MARKED,
        requestStatus: LeaveRequestStatus.PENDING,
      })),
      skipDuplicates: true,
    })).count;

    // fetch unprompted rows, skipping admin-marked off days (NO + APPROVED)
    const rows = await this.prisma.leaveRequest.findMany({
      where: {
        driver: { status: DriverStatus.ACTIVE },
        forDate: dateVal,
        promptSentAt: null,
        NOT: {
          AND: [
            { responseStatus: AvailabilityResponseStatus.NO },
            { requestStatus: LeaveRequestStatus.APPROVED },
          ],
        },
      },
      select: {
        id: true,
        driverId: true,
        forDate: true,
        responseStatus: true,
      },
    });

    return {
      seededCount,
      candidates: rows.map((r) => ({
        id: r.id,
        driverId: r.driverId,
        forDate: toIsoDate(r.forDate),
        responseStatus: r.responseStatus,
      })),
    };
  }

  async markPromptsSent(ids: string[], sentAt: Date): Promise<void> {
    if (ids.length === 0) return;
    await this.prisma.leaveRequest.updateMany({
      where: { id: { in: ids }, promptSentAt: null },
      data: { promptSentAt: sentAt },
    });
  }

  async findPendingUnescalatedLeaves(): Promise<LeaveRequestRecord[]> {
    const rows = await this.prisma.leaveRequest.findMany({
      where: {
        responseStatus: AvailabilityResponseStatus.NO,
        requestStatus: LeaveRequestStatus.PENDING,
        escalatedAt: null,
      },
      orderBy: { createdAt: 'asc' },
      include: leaveRequestInclude,
    });
    return rows.map(mapRecord);
  }

  async markEscalatedAtomic(id: string, createdAt: string, escalatedAt: Date): Promise<boolean> {
    const result = await this.prisma.leaveRequest.updateMany({
      where: {
        id,
        // PostgreSQL timestamps can have sub-millisecond precision.
        createdAt: { lt: new Date(Date.parse(createdAt) + 1) },
        responseStatus: AvailabilityResponseStatus.NO,
        requestStatus: LeaveRequestStatus.PENDING,
        escalatedAt: null,
      },
      data: { escalatedAt },
    });
    return result.count > 0;
  }

  async findStaffRecipientsByRolesAndRegion(
    roles: string[],
    regionId: string | null,
  ): Promise<string[]> {
    const roleEnums = roles as AdminRole[];
    if (regionId) {
      const regional = await this.prisma.admin.findMany({
        where: {
          role: { in: roleEnums },
          user: { status: 'ACTIVE' },
          regions: { some: { regionId } },
        },
        select: { userId: true },
      });
      if (regional.length > 0) {
        return regional.map((a) => a.userId);
      }
    }

    const fallback = await this.prisma.admin.findMany({
      where: { role: AdminRole.SUPER_ADMIN, user: { status: 'ACTIVE' } },
      select: { userId: true },
    });
    return [...new Set(fallback.map((a) => a.userId))];
  }
}
