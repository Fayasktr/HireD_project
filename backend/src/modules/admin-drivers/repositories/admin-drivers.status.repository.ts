import { PrismaClient } from '@prisma/client';
import {
  AdminDriverEntity,
  DriverOngoingTripDetailDto,
  DriverTripCounts,
  DriverStatus,
  ImpactedUpcomingTripDto,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
} from '../types/admin-drivers.types.js';
import { BadRequestError, NotFoundError } from '@/shared/errors/app.error.js';
import {
  driverUserInclude,
  mapToDriverEntity,
  mapUpcomingTripRecord,
} from './admin-drivers.repository.mapper.js';

// driver status transitions, suspension, and trip audit repository helpers
export class AdminDriversStatusRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findActiveTripsCountByDriverId(driverId: string): Promise<number> {
    return await this.db.trip.count({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
    });
  }

  public async revokeDriverSessions(driverId: string): Promise<number> {
    const result = await this.db.driverRefreshToken.updateMany({
      where: {
        driverId,
        isRevoked: false,
      },
      data: {
        isRevoked: true,
      },
    });
    return result.count;
  }

  public async updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult> {
    return await this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.driver.findUnique({
        where: { id: input.driverId },
        include: driverUserInclude,
      });

      if (!existing) {
        throw new NotFoundError('Driver', input.driverId);
      }

      const previousStatus = existing.status as DriverStatus;
      if (previousStatus === input.targetStatus) {
        throw new BadRequestError(`Driver is already in ${input.targetStatus} status.`);
      }

      let revokedSessionsCount = 0;
      if (input.targetStatus === DriverStatus.SUSPENDED) {
        const revokeResult = await tx.driverRefreshToken.updateMany({
          where: {
            driverId: input.driverId,
            isRevoked: false,
          },
          data: {
            isRevoked: true,
          },
        });
        revokedSessionsCount = revokeResult.count;
      }

      const updatedRecord = await tx.driver.update({
        where: { id: input.driverId },
        data: {
          status: input.targetStatus,
        },
        include: driverUserInclude,
      });

      return {
        driver: mapToDriverEntity(updatedRecord),
        previousStatus,
        newStatus: input.targetStatus,
        revokedSessionsCount,
        reason: input.reason?.trim() ?? null,
        updatedAt: updatedRecord.updatedAt,
      };
    });
  }

  public async findOngoingTripsCountByDriverId(driverId: string): Promise<number> {
    return await this.db.trip.count({
      where: {
        driverId,
        status: 'ONGOING',
      },
    });
  }

  public async findUpcomingAssignedTripsByDriverId(
    driverId: string
  ): Promise<ImpactedUpcomingTripDto[]> {
    const records = await this.db.trip.findMany({
      where: {
        driverId,
        status: 'ASSIGNED',
      },
      include: {
        route: true,
      },
      orderBy: {
        scheduledAt: 'asc',
      },
    });

    return records.map((r: any) => mapUpcomingTripRecord(r));
  }

  public async findOngoingTripByDriverId(
    driverId: string
  ): Promise<DriverOngoingTripDetailDto | null> {
    const record = await this.db.trip.findFirst({
      where: {
        driverId,
        status: 'ONGOING',
      },
      include: {
        route: true,
        contact: true,
        execution: true,
      },
    });

    if (!record) return null;

    return {
      tripId: record.id,
      tripCode: record.code,
      status: 'ONGOING',
      scheduledAt: record.scheduledAt,
      startedAt: record.execution?.startedAt ?? null,
      pickupAddress: record.route?.pickupAddress ?? '',
      dropAddress: record.route?.dropAddress ?? '',
      company: record.company,
      etaMinutes: record.route?.etaMinutes ?? 0,
      distanceKm: Number(record.route?.distanceKm ?? 0),
      contactName: record.contact?.contactName ?? '',
      contactPhone: record.contact?.contactPhone ?? '',
    };
  }

  public async getDriverTripCounts(driverId: string): Promise<DriverTripCounts> {
    const counts = await this.prisma.trip.groupBy({
      by: ['status'],
      where: { driverId },
      _count: { _all: true },
    });

    return {
      totalTripsCount: counts.reduce((total, { _count }) => total + _count._all, 0),
      activeOngoingTripsCount: counts.find(({ status }) => status === 'ONGOING')?._count._all ?? 0,
      totalCompletedTripsCount: counts.find(({ status }) => status === 'CLOSED')?._count._all ?? 0,
    };
  }

  public async suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult> {
    return await this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.driver.findUnique({
        where: { id: input.driverId },
        include: driverUserInclude,
      });

      if (!existing) {
        throw new NotFoundError('Driver', input.driverId);
      }

      if (existing.status === DriverStatus.SUSPENDED) {
        throw new BadRequestError('Driver is already suspended.');
      }

      const ongoingCount = await tx.trip.count({
        where: {
          driverId: input.driverId,
          status: 'ONGOING',
        },
      });

      if (ongoingCount > 0) {
        throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
      }

      const upcomingRecords = await tx.trip.findMany({
        where: {
          driverId: input.driverId,
          status: 'ASSIGNED',
        },
        include: {
          route: true,
        },
        orderBy: {
          scheduledAt: 'asc',
        },
      });

      const impactedUpcomingTrips: ImpactedUpcomingTripDto[] = upcomingRecords.map((r: any) =>
        mapUpcomingTripRecord(r)
      );

      const revokeResult = await tx.driverRefreshToken.updateMany({
        where: {
          driverId: input.driverId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
        },
      });

      const updatedRecord = await tx.driver.update({
        where: { id: input.driverId },
        data: {
          status: DriverStatus.SUSPENDED,
        },
        include: driverUserInclude,
      });

      return {
        driver: mapToDriverEntity(updatedRecord),
        previousStatus: existing.status as DriverStatus,
        newStatus: DriverStatus.SUSPENDED,
        reason: input.reason.trim(),
        revokedSessionsCount: revokeResult.count,
        impactedUpcomingTrips,
        suspendedAt: updatedRecord.updatedAt,
      };
    });
  }

  public async activateDriver(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; previousStatus: DriverStatus; activatedAt: Date }> {
    return await this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.driver.findUnique({
        where: { id: driverId },
        include: driverUserInclude,
      });

      if (!existing) {
        throw new NotFoundError('Driver', driverId);
      }

      if (existing.status === DriverStatus.ACTIVE) {
        throw new BadRequestError('Driver is already active.');
      }

      const updatedRecord = await tx.driver.update({
        where: { id: driverId },
        data: {
          status: DriverStatus.ACTIVE,
          verificationStage: 'ACTIVE',
        },
        include: driverUserInclude,
      });

      return {
        driver: mapToDriverEntity(updatedRecord),
        previousStatus: existing.status as DriverStatus,
        activatedAt: updatedRecord.updatedAt,
      };
    });
  }
}
