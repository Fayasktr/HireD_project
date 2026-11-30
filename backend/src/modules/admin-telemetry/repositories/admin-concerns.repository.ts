/**
 * ==============================================================================
 * Admin Concerns Repository: Prisma ORM Implementation
 * File: admin-concerns.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates all database access, queries, and mutations for driver concerns
 * ==============================================================================
 */

import { ConflictError } from '@shared/errors/app.error.js';
import {
  PrismaClient,
  Prisma,
  ConcernType,
  ConcernStatus,
  TripStatus,
  TripOutcome,
  TripClosedBy,
  OrderStatus,
} from '@prisma/client';
import {
  IAdminConcernsRepository,
  AdminConcernsQueryDto,
  AdminConcernItemDto,
  AdminConcernsSummaryDto,
} from '../types/admin-concerns.types.js';

const concernInclude = {
  trip: {
    select: {
      id: true,
      code: true,
      status: true,
      company: true,
      scheduledAt: true,
      route: {
        select: {
          pickupAddress: true,
          dropAddress: true,
          routeShortLabel: true,
          vehicleNeeded: true,
        },
      },
      order: {
        select: {
          company: {
            select: {
              companyName: true,
            },
          },
          vehicleRequirement: {
            select: {
              vehicle: {
                select: {
                  makeAndModel: true,
                  registrationNumber: true,
                  vehicleType: true,
                },
              },
            },
          },
        },
      },
    },
  },
  driver: {
    select: {
      id: true,
      driverCode: true,
      zone: true,
      vehicleTypes: true,
      user: {
        select: {
          fullName: true,
          phone: true,
        },
      },
    },
  },
} satisfies Prisma.ConcernInclude;

type ConcernPrismaRow = Prisma.ConcernGetPayload<{ include: typeof concernInclude }>;

export class PrismaAdminConcernsRepository implements IAdminConcernsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private mapRowToDto(row: ConcernPrismaRow): AdminConcernItemDto {
    const trip = row.trip;
    const driver = row.driver;
    const route = trip?.route;
    const order = trip?.order;
    const vehicle = order?.vehicleRequirement?.vehicle;

    const companyName =
      order?.company?.companyName ||
      trip?.company ||
      'Corporate Client';

    const pickupAddress = route?.pickupAddress || 'Origin Depot';
    const dropAddress = route?.dropAddress || 'Destination Hub';
    const scheduledAt = trip?.scheduledAt
      ? trip.scheduledAt.toISOString()
      : row.createdAt.toISOString();

    const vehicleNumber = vehicle?.registrationNumber || 'KL-07-XX-0000';
    const vehicleType =
      vehicle?.vehicleType ||
      route?.vehicleNeeded ||
      (Array.isArray(driver?.vehicleTypes) && driver.vehicleTypes[0] ? driver.vehicleTypes[0] : 'van');
    const vehicleModel = vehicle?.makeAndModel || undefined;

    return {
      id: row.id,
      tripId: row.tripId,
      tripCode: trip?.code || 'TRP-N/A',
      tripStatus: trip?.status || (row.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING'),
      companyName,
      type: row.type,
      reason: row.reason,
      description: row.description,
      status: row.status,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      remark: row.remark,
      raisedAt: row.createdAt.toISOString(),
      latitude: row.latitude ? Number(row.latitude) : null,
      longitude: row.longitude ? Number(row.longitude) : null,
      driver: {
        id: driver?.id || row.driverId,
        driverCode: driver?.driverCode || 'DRV-N/A',
        fullName: driver?.user?.fullName || 'Assigned Driver',
        phone: driver?.user?.phone || '+91 90000 00000',
        district: driver?.zone || 'Ernakulam',
        vehicleType,
        vehicleNumber,
        vehicleModel,
      },
      route: {
        pickupAddress,
        dropAddress,
        scheduledAt,
      },
    };
  }

  public async findConcerns(query: AdminConcernsQueryDto): Promise<{
    items: AdminConcernItemDto[];
    total: number;
    summary: AdminConcernsSummaryDto;
  }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const regionFilter: Prisma.ConcernWhereInput = query.regionIds
      ? { trip: { pickupRegionId: { in: query.regionIds } } }
      : {};
    const where: Prisma.ConcernWhereInput = { ...regionFilter };

    if (query.status && query.status !== 'ALL') {
      where.status = query.status as ConcernStatus;
    }

    if (query.type && query.type !== 'ALL') {
      where.type = query.type as ConcernType;
    }

    if (query.search && query.search.trim().length > 0) {
      const searchTerm = query.search.trim();
      where.OR = [
        { description: { contains: searchTerm, mode: 'insensitive' } },
        { remark: { contains: searchTerm, mode: 'insensitive' } },
        { trip: { code: { contains: searchTerm, mode: 'insensitive' } } },
        { trip: { company: { contains: searchTerm, mode: 'insensitive' } } },
        { trip: { route: { pickupAddress: { contains: searchTerm, mode: 'insensitive' } } } },
        { trip: { route: { dropAddress: { contains: searchTerm, mode: 'insensitive' } } } },
        { driver: { driverCode: { contains: searchTerm, mode: 'insensitive' } } },
        { driver: { user: { fullName: { contains: searchTerm, mode: 'insensitive' } } } },
        { driver: { user: { phone: { contains: searchTerm, mode: 'insensitive' } } } },
      ];
    }

    const [rows, total, totalAll, pendingCount, emergencyCount, preTripCount, approvedCount, rejectedCount] =
      await Promise.all([
        this.prisma.concern.findMany({
          where,
          include: concernInclude,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.concern.count({ where }),
        this.prisma.concern.count({ where: regionFilter }),
        this.prisma.concern.count({ where: { ...regionFilter, status: ConcernStatus.PENDING_REVIEW } }),
        this.prisma.concern.count({ where: { ...regionFilter, type: ConcernType.EMERGENCY } }),
        this.prisma.concern.count({ where: { ...regionFilter, type: ConcernType.PRE_TRIP } }),
        this.prisma.concern.count({
          where: { ...regionFilter, status: { in: [ConcernStatus.APPROVED, ConcernStatus.CLOSED_BY_ADMIN] } },
        }),
        this.prisma.concern.count({ where: { ...regionFilter, status: ConcernStatus.REJECTED } }),
      ]);

    const items = rows.map((r) => this.mapRowToDto(r));

    const summary: AdminConcernsSummaryDto = {
      totalConcerns: totalAll,
      pendingCount,
      emergencyCount,
      preTripCount,
      approvedCount,
      rejectedCount,
    };

    return {
      items,
      total,
      summary,
    };
  }

  public async acknowledgeConcern(id: string, actorId: string, regionIds?: string[]): Promise<void> {
    await this.prisma.concern.updateMany({
      where: {
        id,
        status: ConcernStatus.PENDING_REVIEW,
        acknowledgedAt: null,
        ...(regionIds && { trip: { pickupRegionId: { in: regionIds } } }),
      },
      data: { acknowledgedAt: new Date(), acknowledgedById: actorId },
    });
  }

  public async findConcernById(id: string): Promise<AdminConcernItemDto | null> {
    const row = await this.prisma.concern.findUnique({
      where: { id },
      include: concernInclude,
    });

    if (!row) return null;
    return this.mapRowToDto(row);
  }

  public async approveConcern(id: string, remark?: string): Promise<AdminConcernItemDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.concern.findUnique({
        where: { id },
        include: {
          trip: {
            select: {
              id: true,
              orderId: true,
            },
          },
        },
      });

      const updated = await tx.concern.update({
        where: { id, status: ConcernStatus.PENDING_REVIEW },
        data: {
          status: ConcernStatus.APPROVED,
          ...(remark !== undefined ? { remark } : {}),
        },
        include: concernInclude,
      });

      // close trip on emergency concern
      if (existing?.type === ConcernType.EMERGENCY && existing.tripId) {
        await tx.trip.update({
          where: {
            id: existing.tripId,
            recoveryOrderId: null,
            status: { in: ['ONGOING', 'ISSUE_IN_BETWEEN_TRIP', 'DRIVER_REACHED_DESTINATION'] },
          },
          data: {
            status: TripStatus.CLOSED,
            closure: {
              upsert: {
                create: {
                  outcome: TripOutcome.CLOSED_BY_ADMIN,
                  closedBy: TripClosedBy.ADMIN,
                  closureNote: remark ?? 'Closed via emergency concern approval',
                  closureNotedAt: new Date(),
                },
                update: {
                  outcome: TripOutcome.CLOSED_BY_ADMIN,
                  closedBy: TripClosedBy.ADMIN,
                  closureNote: remark ?? 'Closed via emergency concern approval',
                  closureNotedAt: new Date(),
                },
              },
            },
          },
        });

        if (existing.trip?.orderId) {
          await tx.order.update({
            where: { id: existing.trip.orderId },
            data: {
              status: OrderStatus.COMPLETED,
            },
          });
        }
      }

      return this.mapRowToDto(updated);
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new ConflictError('The incident or trip state changed. Refresh and try again.');
      }
      throw error;
    });
  }

  public async rejectConcern(id: string, reason: string): Promise<AdminConcernItemDto> {
    const updated = await this.prisma.concern.update({
      where: { id },
      data: {
        status: ConcernStatus.REJECTED,
        remark: reason,
      },
      include: concernInclude,
    });

    return this.mapRowToDto(updated);
  }
}

