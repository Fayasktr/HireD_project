/**
 * ==============================================================================
 * Admin Expenses Prisma Repository (ADM-023 / US-055)
 * File: src/modules/admin-expenses/repositories/admin-expenses.repository.ts
 *
 * Implements data persistence and retrieval for trip expenses with Prisma ORM.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & SOLID).
 * Identity/route/execution live on nested relations; entity shape stays flat for DTOs.
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  AdminExpenseEntity,
  IAdminExpensesRepository,
  ListExpensesQueryDto,
  UpdateExpenseReviewInput,
} from '../types/admin-expenses.types';

const expenseDetailInclude = {
  trip: {
    select: {
      id: true,
      code: true,
      status: true,
      company: true,
      route: {
        select: {
          routeShortLabel: true,
          pickupAddress: true,
          dropAddress: true,
        },
      },
      execution: {
        select: {
          startedAt: true,
          completedAt: true,
        },
      },
    },
  },
  driver: {
    select: {
      id: true,
      driverCode: true,
      vehicleTypes: true,
      user: {
        select: {
          fullName: true,
          phone: true,
        },
      },
    },
  },
  reviewer: {
    select: {
      userId: true,
      role: true,
      user: {
        select: {
          email: true,
        },
      },
    },
  },
} satisfies Prisma.TripExpenseInclude;

type ExpenseDetailRow = Prisma.TripExpenseGetPayload<{ include: typeof expenseDetailInclude }>;

export class PrismaAdminExpensesRepository implements IAdminExpensesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private mapRecordToEntity(record: ExpenseDetailRow): AdminExpenseEntity {
    return {
      id: record.id,
      tripId: record.tripId,
      driverId: record.driverId,
      type: record.type,
      amount: record.amount ? Number(record.amount).toFixed(2) : '0.00',
      description: record.description ?? null,
      receiptPath: record.receiptPath ?? null,
      status: record.status,
      approvedAmount:
        record.approvedAmount !== null && record.approvedAmount !== undefined
          ? Number(record.approvedAmount).toFixed(2)
          : null,
      rejectionReason: record.rejectionReason ?? null,
      reviewedBy: record.reviewedBy ?? null,
      reviewedAt: record.reviewedAt ?? null,
      auditNotes: record.auditNotes ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      trip: record.trip
        ? {
            id: record.trip.id,
            code: record.trip.code,
            status: record.trip.status,
            routeShortLabel: record.trip.route?.routeShortLabel ?? null,
            company: record.trip.company ?? null,
            pickupAddress: record.trip.route?.pickupAddress ?? null,
            dropAddress: record.trip.route?.dropAddress ?? null,
            startedAt: record.trip.execution?.startedAt ?? null,
            completedAt: record.trip.execution?.completedAt ?? null,
          }
        : undefined,
      driver: record.driver
        ? {
            id: record.driver.id,
            driverCode: record.driver.driverCode,
            fullName: record.driver.user?.fullName ?? '',
            phone: record.driver.user?.phone ?? '',
            vehicleType:
              record.driver.vehicleTypes?.length > 0
                ? record.driver.vehicleTypes.join(', ')
                : null,
            vehicleNumber: null,
          }
        : undefined,
      reviewer: record.reviewer
        ? {
            id: record.reviewer.userId,
            email: record.reviewer.user?.email ?? '',
            role: record.reviewer.role,
          }
        : null,
    };
  }

  public async findById(id: string, regionIds?: string[]): Promise<AdminExpenseEntity | null> {
    const record = await this.prisma.tripExpense.findUnique({
      where: { id, ...(regionIds ? { trip: { pickupRegionId: { in: regionIds } } } : {}) },
      include: expenseDetailInclude,
    });

    if (!record) return null;
    return this.mapRecordToEntity(record);
  }

  public async findMany(
    query: ListExpensesQueryDto
  ): Promise<{ expenses: AdminExpenseEntity[]; total: number }> {
    const where: Prisma.TripExpenseWhereInput = query.regionIds ? { trip: { pickupRegionId: { in: query.regionIds } } } : {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.tripId) {
      where.tripId = query.tripId;
    }
    if (query.driverId) {
      where.driverId = query.driverId;
    }
    if (query.type) {
      where.type = query.type;
    }

    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const orderBy = { [sortBy]: sortOrder };

    const [records, total] = await Promise.all([
      this.prisma.tripExpense.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: expenseDetailInclude,
      }),
      this.prisma.tripExpense.count({ where }),
    ]);

    return {
      expenses: records.map((record) => this.mapRecordToEntity(record)),
      total,
    };
  }

  public async updateReview(
    id: string,
    input: UpdateExpenseReviewInput
  ): Promise<AdminExpenseEntity> {
    const record = await this.prisma.tripExpense.update({
      where: { id },
      data: {
        status: input.status,
        approvedAmount:
          input.approvedAmount !== null
            ? new Prisma.Decimal(input.approvedAmount)
            : null,
        rejectionReason: input.rejectionReason,
        reviewedBy: input.reviewedBy,
        reviewedAt: input.reviewedAt,
        auditNotes: input.auditNotes,
      },
      include: expenseDetailInclude,
    });

    return this.mapRecordToEntity(record);
  }

  public async countByStatus(regionIds?: string[]): Promise<{
    totalSubmitted: number;
    totalApproved: number;
    totalRejected: number;
  }> {
    const scope = regionIds ? { trip: { pickupRegionId: { in: regionIds } } } : {};
    const counts = await this.prisma.tripExpense.groupBy({
      by: ['status'],
      where: { ...scope, status: { in: ['SUBMITTED', 'APPROVED', 'REJECTED'] } },
      _count: { _all: true },
    });
    return {
      totalSubmitted: counts.find(({ status }) => status === 'SUBMITTED')?._count._all ?? 0,
      totalApproved: counts.find(({ status }) => status === 'APPROVED')?._count._all ?? 0,
      totalRejected: counts.find(({ status }) => status === 'REJECTED')?._count._all ?? 0,
    };
  }
}
