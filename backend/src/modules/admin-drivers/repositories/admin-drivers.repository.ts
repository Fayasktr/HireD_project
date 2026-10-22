/**
 * ==============================================================================
 * Prisma Admin Drivers Repository Adapter
 * File: src/modules/admin-drivers/repositories/admin-drivers.repository.ts
 *
 * Implements IAdminDriversRepository for PostgreSQL via Prisma ORM.
 * Strictly encapsulates all database access and Prisma queries.
 * Supports ADM-007 (US-018) and ADM-008 (US-019).
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  CreateDriverPersistenceInput,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  IAdminDriversRepository,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
  ImpactedUpcomingTripDto,
  DriverOngoingTripDetailDto,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  DriverDirectoryQueryDto,
  AdminDriverListItemDto,
  REQUIRED_KYC_SLOTS,
} from '../types/admin-drivers.types.js';
import { DuplicateError, NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';

export class PrismaAdminDriversRepository implements IAdminDriversRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  private mapToEntity(record: any): AdminDriverEntity {
    return new AdminDriverEntity({
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.fullName,
      email: record.email,
      phone: record.phone,
      passwordHash: record.passwordHash,
      district: record.district,
      pincode: record.pincode,
      locality: record.locality,
      vehicleType: record.vehicleType,
      vehicleNumber: record.vehicleNumber,
      vehicleModel: record.vehicleModel,
      status: record.status as DriverStatus,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  private mapDocumentToEntity(record: any): AdminDriverDocumentEntity {
    return new AdminDriverDocumentEntity({
      id: record.id,
      driverId: record.driverId,
      documentType: record.documentType as DriverDocumentType,
      side: record.side as DriverDocumentSide,
      objectKey: record.objectKey,
      originalFileName: record.originalFileName,
      contentType: record.contentType,
      sizeBytes: record.sizeBytes,
      status: record.status as DriverDocumentStatus,
      submittedAt: record.submittedAt,
      reviewedAt: record.reviewedAt,
      rejectionReason: record.rejectionReason,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  // ==============================================================================
  // ADM-007 Walk-in Registration Queries
  // ==============================================================================

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { phone },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { email },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { driverCode },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    try {
      const record = await this.db.driver.create({
        data: {
          driverCode: data.driverCode,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          passwordHash: data.passwordHash,
          district: data.district,
          pincode: data.pincode,
          locality: data.locality,
          vehicleType: data.vehicleType,
          vehicleNumber: data.vehicleNumber,
          vehicleModel: data.vehicleModel,
          status: data.status,
        },
      });

      return this.mapToEntity(record);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : 'field';
        throw new DuplicateError('Driver', target, 'unique constraint violated');
      }
      throw error;
    }
  }

  // ==============================================================================
  // ADM-008 KYC Inspection & Verification Desk Queries
  // ==============================================================================

  public async findById(id: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { id },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]> {
    const records = await this.db.driverDocument.findMany({
      where: { driverId },
      orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
    });
    return records.map((r: any) => this.mapDocumentToEntity(r));
  }

  public async findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null> {
    const record = await this.db.driverDocument.findUnique({
      where: {
        driverId_documentType_side: {
          driverId,
          documentType,
          side,
        },
      },
    });
    return record ? this.mapDocumentToEntity(record) : null;
  }

  public async updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity> {
    const record = await this.db.driverDocument.update({
      where: {
        driverId_documentType_side: {
          driverId,
          documentType,
          side,
        },
      },
      data: {
        status,
        rejectionReason,
        reviewedAt,
      },
    });
    return this.mapDocumentToEntity(record);
  }

  public async updateDriverStatus(driverId: string, status: DriverStatus): Promise<AdminDriverEntity> {
    const record = await this.db.driver.update({
      where: { id: driverId },
      data: { status },
    });
    return this.mapToEntity(record);
  }

  public async reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }> {
    return await this.prisma.$transaction(async (tx: any) => {
      const updatedRecord = await tx.driverDocument.update({
        where: {
          driverId_documentType_side: {
            driverId,
            documentType,
            side,
          },
        },
        data: {
          status,
          rejectionReason,
          reviewedAt,
        },
      });

      let newDriverStatus: DriverStatus | undefined;
      if (promoteToActive) {
        const driverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.ACTIVE },
        });
        newDriverStatus = driverRecord.status as DriverStatus;
      }

      return {
        document: this.mapDocumentToEntity(updatedRecord),
        updatedDriverStatus: newDriverStatus,
      };
    });
  }

  // ==============================================================================
  // ADM-009 Status Transition Desk Queries
  // ==============================================================================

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
      // 1. Fetch current driver state inside transaction
      const existing = await tx.driver.findUnique({
        where: { id: input.driverId },
      });

      if (!existing) {
        throw new NotFoundError('Driver', input.driverId);
      }

      const previousStatus = existing.status as DriverStatus;
      if (previousStatus === input.targetStatus) {
        throw new BadRequestError(`Driver is already in ${input.targetStatus} status.`);
      }

      // 2. Revoke sessions if target is SUSPENDED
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

      // 3. Update driver status
      const updatedRecord = await tx.driver.update({
        where: { id: input.driverId },
        data: {
          status: input.targetStatus,
        },
      });

      return {
        driver: this.mapToEntity(updatedRecord),
        previousStatus,
        newStatus: input.targetStatus,
        revokedSessionsCount,
        reason: input.reason?.trim() ?? null,
        updatedAt: updatedRecord.updatedAt,
      };
    });
  }

  // ==============================================================================
  // ADM-010: Driver Suspension & Fleet Audit Queries
  // ==============================================================================

  public async findOngoingTripsCountByDriverId(driverId: string): Promise<number> {
    return await this.db.trip.count({
      where: {
        driverId,
        status: 'ONGOING',
      },
    });
  }

  public async findUpcomingAssignedTripsByDriverId(driverId: string): Promise<ImpactedUpcomingTripDto[]> {
    const records = await this.db.trip.findMany({
      where: {
        driverId,
        status: 'ASSIGNED',
      },
      orderBy: {
        scheduledAt: 'asc',
      },
    });

    return records.map((r: any) => ({
      tripId: r.id,
      tripCode: r.code,
      scheduledAt: r.scheduledAt,
      pickupAddress: r.pickupAddress,
      dropAddress: r.dropAddress,
      company: r.company,
      etaMinutes: r.etaMinutes,
      distanceKm: Number(r.distanceKm),
      vehicleNeeded: r.vehicleNeeded,
    }));
  }

  public async findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null> {
    const record = await this.db.trip.findFirst({
      where: {
        driverId,
        status: 'ONGOING',
      },
    });

    if (!record) return null;

    return {
      tripId: record.id,
      tripCode: record.code,
      status: 'ONGOING',
      scheduledAt: record.scheduledAt,
      startedAt: record.startedAt,
      pickupAddress: record.pickupAddress,
      dropAddress: record.dropAddress,
      company: record.company,
      etaMinutes: record.etaMinutes,
      distanceKm: Number(record.distanceKm),
      contactName: record.contactName,
      contactPhone: record.contactPhone,
    };
  }

  public async countCompletedTripsByDriverId(driverId: string): Promise<number> {
    return await this.db.trip.count({
      where: {
        driverId,
        status: 'CLOSED',
      },
    });
  }

  public async suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult> {
    return await this.prisma.$transaction(async (tx: any) => {
      const existing = await tx.driver.findUnique({
        where: { id: input.driverId },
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
        orderBy: {
          scheduledAt: 'asc',
        },
      });

      const impactedUpcomingTrips: ImpactedUpcomingTripDto[] = upcomingRecords.map((r: any) => ({
        tripId: r.id,
        tripCode: r.code,
        scheduledAt: r.scheduledAt,
        pickupAddress: r.pickupAddress,
        dropAddress: r.dropAddress,
        company: r.company,
        etaMinutes: r.etaMinutes,
        distanceKm: Number(r.distanceKm),
        vehicleNeeded: r.vehicleNeeded,
      }));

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
      });

      return {
        driver: this.mapToEntity(updatedRecord),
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
        },
      });

      return {
        driver: this.mapToEntity(updatedRecord),
        previousStatus: existing.status as DriverStatus,
        activatedAt: updatedRecord.updatedAt,
      };
    });
  }

  // ==============================================================================
  // ADM-011 (US-023): Driver Directory Search, Multi-Filter & Pagination Desk
  // ==============================================================================

  public async findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{ drivers: AdminDriverListItemDto[]; total: number }> {
    const { page, limit, status, vehicleType, district, search, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // 1. Construct Prisma where clauses
    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (vehicleType) {
      where.vehicleType = {
        equals: vehicleType,
        mode: 'insensitive',
      };
    }

    if (district) {
      where.district = {
        equals: district,
        mode: 'insensitive',
      };
    }

    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term } },
        { email: { contains: term, mode: 'insensitive' } },
        { driverCode: { contains: term, mode: 'insensitive' } },
        { vehicleNumber: { contains: term, mode: 'insensitive' } },
      ];
    }

    // 2. Execute count and findMany in parallel
    const [total, records] = await Promise.all([
      this.db.driver.count({ where }),
      this.db.driver.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortBy]: sortOrder,
        },
        include: {
          documents: {
            select: {
              documentType: true,
              side: true,
              status: true,
            },
          },
          trips: {
            where: {
              status: { in: ['ASSIGNED', 'ONGOING', 'CLOSED'] },
            },
            select: {
              status: true,
            },
          },
        },
      }),
    ]);

    // 3. Transform records into AdminDriverListItemDto
    const drivers: AdminDriverListItemDto[] = records.map((record: any) => {
      // Compute KYC slots compliance
      const approvedSlots = new Set<string>();
      for (const doc of record.documents || []) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlots.add(`${doc.documentType}_${doc.side}`);
        }
      }

      const approvedCount = approvedSlots.size;
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlots.has(`${slot.documentType}_${slot.side}`)
      );

      // Compute fleet statistics
      const trips = record.trips || [];
      let hasOngoingTrip = false;
      let activeTripsCount = 0;
      let completedTripsCount = 0;

      for (const trip of trips) {
        if (trip.status === 'ONGOING') {
          hasOngoingTrip = true;
          activeTripsCount++;
        } else if (trip.status === 'ASSIGNED') {
          activeTripsCount++;
        } else if (trip.status === 'CLOSED') {
          completedTripsCount++;
        }
      }

      return {
        id: record.id,
        driverCode: record.driverCode,
        fullName: record.fullName,
        phone: record.phone,
        email: record.email,
        status: record.status as DriverStatus,
        district: record.district,
        pincode: record.pincode,
        locality: record.locality,
        vehicleType: record.vehicleType,
        vehicleNumber: record.vehicleNumber,
        vehicleModel: record.vehicleModel,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        kycSummary: {
          totalRequired: REQUIRED_KYC_SLOTS.length,
          approvedCount,
          isFullyCompliant,
        },
        fleetStats: {
          hasOngoingTrip,
          activeTripsCount,
          completedTripsCount,
        },
      };
    });

    return { drivers, total };
  }
}



