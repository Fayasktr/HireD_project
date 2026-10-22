/**
 * ==============================================================================
 * Admin Telemetry Repository: Prisma ORM Implementation (ADM-020 / US-047)
 * File: admin-telemetry.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates all database queries for live ongoing trips and telemetry
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  IAdminTelemetryRepository,
  LiveTripRecord,
  LiveTripsQueryDto,
  LiveTripsSummaryDto,
} from '../types/admin-telemetry.types.js';

export class PrismaAdminTelemetryRepository implements IAdminTelemetryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Builds the Prisma where clause based on query filters
   */
  private buildWhereClause(query: LiveTripsQueryDto): Prisma.TripWhereInput {
    const where: Prisma.TripWhereInput = {};

    // Status filter
    if (query.status === 'ASSIGNED') {
      where.status = 'ASSIGNED';
    } else if (query.status === 'ALL_ACTIVE') {
      where.status = { in: ['ONGOING', 'ASSIGNED'] };
    } else {
      // Default to ONGOING
      where.status = 'ONGOING';
    }

    // Company filter
    if (query.companyId) {
      where.order = {
        companyId: query.companyId,
      };
    }

    // Driver filter
    if (query.driverId) {
      where.driverId = query.driverId;
    }

    // In-transit concern filter
    if (typeof query.hasConcern === 'boolean') {
      where.concernPending = query.hasConcern;
    }

    // Full-text search across relevant identifiers and text fields
    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { pickupAddress: { contains: term, mode: 'insensitive' } },
        { dropAddress: { contains: term, mode: 'insensitive' } },
        { company: { contains: term, mode: 'insensitive' } },
        { driver: { fullName: { contains: term, mode: 'insensitive' } } },
        { driver: { driverCode: { contains: term, mode: 'insensitive' } } },
        { driver: { vehicleNumber: { contains: term, mode: 'insensitive' } } },
        { order: { code: { contains: term, mode: 'insensitive' } } },
      ];
    }

    return where;
  }

  /**
   * Retrieves active ongoing trips matching filters with pagination and aggregates
   */
  public async findLiveTrips(query: LiveTripsQueryDto): Promise<{
    records: LiveTripRecord[];
    total: number;
    summary: LiveTripsSummaryDto;
  }> {
    const where = this.buildWhereClause(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy ?? 'scheduledAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const orderBy: Prisma.TripOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const includeRelations = {
      driver: {
        select: {
          id: true,
          driverCode: true,
          fullName: true,
          phone: true,
          vehicleType: true,
          vehicleNumber: true,
          vehicleModel: true,
          status: true,
        },
      },
      order: {
        select: {
          id: true,
          code: true,
          status: true,
          companyId: true,
          company: {
            select: {
              id: true,
              companyName: true,
              contactPerson: true,
              contactPhone: true,
            },
          },
          vehicle: {
            select: {
              id: true,
              makeAndModel: true,
              registrationNumber: true,
              vehicleType: true,
              fuelType: true,
              transmission: true,
            },
          },
        },
      },
      concerns: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: {
          id: true,
          type: true,
          reason: true,
          description: true,
          status: true,
          createdAt: true,
        },
      },
    };

    // Execute queries in parallel
    const [records, total, totalOngoing, totalAssigned, totalWithConcerns] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: includeRelations,
      }),
      this.prisma.trip.count({ where }),
      this.prisma.trip.count({ where: { status: 'ONGOING' } }),
      this.prisma.trip.count({ where: { status: 'ASSIGNED' } }),
      this.prisma.trip.count({
        where: {
          status: { in: ['ONGOING', 'ASSIGNED'] },
          concernPending: true,
        },
      }),
    ]);

    // Calculate delayed ongoing trips
    const now = Date.now();
    let totalDelayed = 0;
    for (const record of records) {
      if (record.status === 'ONGOING' && record.startedAt) {
        const elapsedMinutes = Math.floor((now - new Date(record.startedAt).getTime()) / 60000);
        if (elapsedMinutes > record.etaMinutes) {
          totalDelayed++;
        }
      } else if (record.status === 'ASSIGNED' && record.scheduledAt) {
        if (new Date(record.scheduledAt).getTime() < now) {
          totalDelayed++;
        }
      }
    }

    return {
      records: records as unknown as LiveTripRecord[],
      total,
      summary: {
        totalOngoing,
        totalAssigned,
        totalWithConcerns,
        totalDelayed,
      },
    };
  }

  /**
   * Finds a single live trip by ID with full relations
   */
  public async findLiveTripById(tripId: string): Promise<LiveTripRecord | null> {
    const record = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
            phone: true,
            vehicleType: true,
            vehicleNumber: true,
            vehicleModel: true,
            status: true,
          },
        },
        order: {
          select: {
            id: true,
            code: true,
            status: true,
            companyId: true,
            company: {
              select: {
                id: true,
                companyName: true,
                contactPerson: true,
                contactPhone: true,
              },
            },
            vehicle: {
              select: {
                id: true,
                makeAndModel: true,
                registrationNumber: true,
                vehicleType: true,
                fuelType: true,
                transmission: true,
              },
            },
          },
        },
        concerns: {
          orderBy: { createdAt: 'desc' as const },
          take: 1,
          select: {
            id: true,
            type: true,
            reason: true,
            description: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    return record as unknown as LiveTripRecord | null;
  }
}
