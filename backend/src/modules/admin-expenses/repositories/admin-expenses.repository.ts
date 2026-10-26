/**
 * ==============================================================================
 * Admin Expenses Prisma Repository (ADM-023 / US-055)
 * File: src/modules/admin-expenses/repositories/admin-expenses.repository.ts
 *
 * Implements data persistence and retrieval for trip expenses with Prisma ORM.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & SOLID).
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  AdminExpenseEntity,
  IAdminExpensesRepository,
  ListExpensesQueryDto,
  UpdateExpenseReviewInput,
} from '../types/admin-expenses.types.js';

export class PrismaAdminExpensesRepository implements IAdminExpensesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private mapRecordToEntity(record: any): AdminExpenseEntity {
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
            routeShortLabel: record.trip.routeShortLabel ?? null,
            company: record.trip.company ?? null,
            pickupAddress: record.trip.pickupAddress ?? null,
            dropAddress: record.trip.dropAddress ?? null,
            startedAt: record.trip.startedAt ?? null,
            completedAt: record.trip.completedAt ?? null,
          }
        : undefined,
      driver: record.driver
        ? {
            id: record.driver.id,
            driverCode: record.driver.driverCode,
            fullName: record.driver.fullName,
            phone: record.driver.phone,
            vehicleType:
              record.driver.vehicleTypes?.length > 0
                ? record.driver.vehicleTypes.join(', ')
                : null,
            vehicleNumber: null,
          }
        : undefined,
      reviewer: record.reviewer
        ? {
            id: record.reviewer.id,
            email: record.reviewer.email,
            role: record.reviewer.role,
          }
        : null,
    };
  }

  public async findById(id: string): Promise<AdminExpenseEntity | null> {
    const record = await this.prisma.tripExpense.findUnique({
      where: { id },
      include: {
        trip: {
          select: {
            id: true,
            code: true,
            status: true,
            routeShortLabel: true,
            company: true,
            pickupAddress: true,
            dropAddress: true,
            startedAt: true,
            completedAt: true,
          },
        },
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
            phone: true,
            vehicleTypes: true,
            fuelTypes: true,
            gearTypes: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!record) return null;
    return this.mapRecordToEntity(record);
  }

  public async findMany(
    query: ListExpensesQueryDto
  ): Promise<{ expenses: AdminExpenseEntity[]; total: number }> {
    const where: Prisma.TripExpenseWhereInput = {};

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
        include: {
          trip: {
            select: {
              id: true,
              code: true,
              status: true,
              routeShortLabel: true,
              company: true,
              pickupAddress: true,
              dropAddress: true,
              startedAt: true,
              completedAt: true,
            },
          },
          driver: {
            select: {
              id: true,
              driverCode: true,
              fullName: true,
              phone: true,
              vehicleTypes: true,
              fuelTypes: true,
              gearTypes: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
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
      include: {
        trip: {
          select: {
            id: true,
            code: true,
            status: true,
            routeShortLabel: true,
            company: true,
            pickupAddress: true,
            dropAddress: true,
            startedAt: true,
            completedAt: true,
          },
        },
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
            phone: true,
            vehicleTypes: true,
            fuelTypes: true,
            gearTypes: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    return this.mapRecordToEntity(record);
  }

  public async countByStatus(): Promise<{
    totalSubmitted: number;
    totalApproved: number;
    totalRejected: number;
  }> {
    const [totalSubmitted, totalApproved, totalRejected] = await Promise.all([
      this.prisma.tripExpense.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.tripExpense.count({ where: { status: 'APPROVED' } }),
      this.prisma.tripExpense.count({ where: { status: 'REJECTED' } }),
    ]);

    return { totalSubmitted, totalApproved, totalRejected };
  }
}
