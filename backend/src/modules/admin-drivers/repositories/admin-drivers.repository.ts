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
  DriverDocumentItemDto,
  DriverOnboardingSummaryDto,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  PendingCreditedTripDto,
  CreatePayoutBatchPersistenceInput,
  DriverPayoutBatchWithRelations,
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
  ): Promise<{ drivers: AdminDriverListItemDto[]; total: number; summary: DriverOnboardingSummaryDto }> {
    const { page, limit, status, vehicleType, district, search, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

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

    const [
      total,
      records,
      totalOnboarding,
      pendingReview,
      pendingOnboarding,
      correctionsNeeded,
      activatedCount,
    ] = await Promise.all([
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
              id: true,
              documentType: true,
              side: true,
              status: true,
              objectKey: true,
              originalFileName: true,
              contentType: true,
              sizeBytes: true,
              submittedAt: true,
              reviewedAt: true,
              rejectionReason: true,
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
      this.db.driver.count({
        where: {
          status: { in: [DriverStatus.PENDING_ONBOARDING, DriverStatus.PENDING_REVIEW] },
        },
      }),
      this.db.driver.count({
        where: { status: DriverStatus.PENDING_REVIEW },
      }),
      this.db.driver.count({
        where: { status: DriverStatus.PENDING_ONBOARDING },
      }),
      this.db.driver.count({
        where: {
          documents: {
            some: {
              status: DriverDocumentStatus.REJECTED,
            },
          },
        },
      }),
      this.db.driver.count({
        where: { status: DriverStatus.ACTIVE },
      }),
    ]);

    const drivers: AdminDriverListItemDto[] = records.map((record: any) => {
      const approvedSlots = new Set<string>();
      for (const doc of record.documents || []) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlots.add(doc.documentType + '_' + doc.side);
        }
      }

      const approvedCount = approvedSlots.size;
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlots.has(slot.documentType + '_' + slot.side)
      );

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

      const documents: DriverDocumentItemDto[] = (record.documents || []).map((doc: any) => ({
        id: doc.id,
        documentType: doc.documentType as DriverDocumentType,
        side: doc.side as DriverDocumentSide,
        status: doc.status as DriverDocumentStatus,
        originalFileName: doc.originalFileName ?? null,
        contentType: doc.contentType ?? null,
        sizeBytes: doc.sizeBytes ?? null,
        submittedAt: doc.submittedAt ?? null,
        reviewedAt: doc.reviewedAt ?? null,
        rejectionReason: doc.rejectionReason ?? null,
        viewUrl: null,
      }));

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
        documents,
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

    const summary: DriverOnboardingSummaryDto = {
      totalOnboarding,
      pendingReview,
      pendingOnboarding,
      correctionsNeeded,
      activatedCount,
    };

    return { drivers, total, summary };
  }

  public async findDriverWithAllDocuments(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; documents: AdminDriverDocumentEntity[] } | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      include: {
        documents: {
          orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
        },
      },
    });

    if (!record) {
      return null;
    }

    const driver = this.mapToEntity(record);
    const documents = (record.documents || []).map((doc: any) => this.mapDocumentToEntity(doc));

    return { driver, documents };
  }

  public async batchReviewDocumentsWithAutoActivation(
    driverId: string,
    reviews: BatchReviewOnboardingSlotDto[],
    autoActivate: boolean
  ): Promise<BatchReviewPersistenceResult> {
    return await this.prisma.$transaction(async (tx: any) => {
      const driverRecord = await tx.driver.findUnique({
        where: { id: driverId },
        include: {
          documents: true,
        },
      });

      if (!driverRecord) {
        throw new NotFoundError('Driver', driverId);
      }

      // Invariant: Cannot approve a document slot that has never been uploaded
      for (const r of reviews) {
        if (r.status === DriverDocumentStatus.APPROVED) {
          const existingDoc = driverRecord.documents?.find(
            (d: any) => d.documentType === r.documentType && d.side === r.side
          );
          if (!existingDoc || !existingDoc.objectKey || existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD) {
            throw new BadRequestError(
              'Cannot approve document ' + r.documentType + ' (' + r.side + ') because it has not been uploaded yet.'
            );
          }
        }
      }

      const now = new Date();
      let reviewsAppliedCount = 0;

      for (const r of reviews) {
        await tx.driverDocument.upsert({
          where: {
            driverId_documentType_side: {
              driverId,
              documentType: r.documentType,
              side: r.side,
            },
          },
          update: {
            status: r.status,
            rejectionReason: r.status === DriverDocumentStatus.REJECTED ? (r.rejectionReason ?? null) : null,
            reviewedAt: now,
          },
          create: {
            driverId,
            documentType: r.documentType,
            side: r.side,
            status: r.status,
            rejectionReason: r.status === DriverDocumentStatus.REJECTED ? (r.rejectionReason ?? null) : null,
            reviewedAt: now,
          },
        });
        reviewsAppliedCount++;
      }

      const refreshedDocs = await tx.driverDocument.findMany({
        where: { driverId },
        orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
      });

      const approvedSlotKeys = new Set<string>();
      let rejectedSlotsCount = 0;

      for (const doc of refreshedDocs) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlotKeys.add(doc.documentType + '_' + doc.side);
        } else if (doc.status === DriverDocumentStatus.REJECTED) {
          rejectedSlotsCount++;
        }
      }

      const approvedSlotsCount = approvedSlotKeys.size;
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlotKeys.has(slot.documentType + '_' + slot.side)
      );

      let activated = false;
      let updatedDriverRecord = driverRecord;

      // Invariant: Auto-activate ONLY if driver is in PENDING_ONBOARDING or PENDING_REVIEW (never SUSPENDED)
      if (
        autoActivate &&
        isFullyCompliant &&
        (driverRecord.status === DriverStatus.PENDING_ONBOARDING ||
          driverRecord.status === DriverStatus.PENDING_REVIEW)
      ) {
        updatedDriverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.ACTIVE },
        });
        activated = true;
      } else if (
        driverRecord.status === DriverStatus.PENDING_ONBOARDING &&
        (approvedSlotsCount > 0 || rejectedSlotsCount > 0)
      ) {
        updatedDriverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.PENDING_REVIEW },
        });
      }

      return {
        driver: this.mapToEntity(updatedDriverRecord),
        documents: refreshedDocs.map((doc: any) => this.mapDocumentToEntity(doc)),
        activated,
        reviewsAppliedCount,
        approvedSlotsCount,
        rejectedSlotsCount,
        isFullyCompliant,
      };
    });
  }

  // ==============================================================================
  // ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk
  // ==============================================================================

  public async findPayoutBatchByIdempotencyKey(
    key: string
  ): Promise<DriverPayoutBatchWithRelations | null> {
    const record = await this.db.driverPayoutBatch.findUnique({
      where: { idempotencyKey: key },
      include: {
        items: {
          include: {
            driver: {
              select: {
                id: true,
                fullName: true,
                driverCode: true,
              },
            },
          },
        },
        trips: {
          select: {
            id: true,
            code: true,
            walletCreditAmount: true,
            driverId: true,
          },
        },
      },
    });

    if (!record) return null;

    return {
      id: record.id,
      batchNumber: record.batchNumber,
      settledByAdminId: record.settledByAdminId,
      totalAmount: record.totalAmount,
      tripsCount: record.tripsCount,
      driversCount: record.driversCount,
      idempotencyKey: record.idempotencyKey,
      notes: record.notes,
      settledAt: record.settledAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      items: (record.items || []).map((item: any) => ({
        id: item.id,
        payoutBatchId: item.payoutBatchId,
        driverId: item.driverId,
        amount: item.amount,
        tripsCount: item.tripsCount,
        createdAt: item.createdAt,
        driver: item.driver
          ? {
              id: item.driver.id,
              fullName: item.driver.fullName,
              driverCode: item.driver.driverCode,
            }
          : undefined,
      })),
      trips: (record.trips || []).map((trip: any) => ({
        id: trip.id,
        code: trip.code,
        walletCreditAmount: trip.walletCreditAmount,
        driverId: trip.driverId,
      })),
    };
  }

  public async verifyDriversExist(driverIds: string[]): Promise<string[]> {
    if (!driverIds || driverIds.length === 0) {
      return [];
    }

    const records = await this.db.driver.findMany({
      where: {
        id: { in: driverIds },
      },
      select: {
        id: true,
      },
    });

    return records.map((r: { id: string }) => r.id);
  }

  public async findPendingCreditedTrips(
    driverIds?: string[]
  ): Promise<PendingCreditedTripDto[]> {
    const whereClause: any = {
      walletCreditAmount: { gt: 0 },
      payoutBatchId: null,
      OR: [
        { payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN'] } },
        { payoutStatus: null },
      ],
    };

    if (driverIds && driverIds.length > 0) {
      whereClause.driverId = { in: driverIds };
    }

    const records = await this.db.trip.findMany({
      where: whereClause,
      select: {
        id: true,
        code: true,
        driverId: true,
        walletCreditAmount: true,
        driver: {
          select: {
            id: true,
            fullName: true,
            driverCode: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return records.map((r: any) => ({
      id: r.id,
      code: r.code,
      driverId: r.driverId,
      driverCode: r.driver?.driverCode,
      driverFullName: r.driver?.fullName,
      walletCreditAmount: Number(r.walletCreditAmount ?? 0),
    }));
  }

  public async createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput
  ): Promise<DriverPayoutBatchWithRelations> {
    return await this.prisma.$transaction(async (tx: any) => {
      // 1. Create the batch record
      const batch = await tx.driverPayoutBatch.create({
        data: {
          batchNumber: input.batchNumber,
          settledByAdminId: input.settledByAdminId,
          totalAmount: input.totalAmount,
          tripsCount: input.tripsCount,
          driversCount: input.driversCount,
          idempotencyKey: input.idempotencyKey,
          notes: input.notes,
          settledAt: new Date(),
        },
      });

      // 2. Create the batch items
      await tx.driverPayoutBatchItem.createMany({
        data: input.items.map((item) => ({
          payoutBatchId: batch.id,
          driverId: item.driverId,
          amount: item.amount,
          tripsCount: item.tripsCount,
        })),
      });

      // 3. Mark all trips as SETTLED and link to payout batch
      const settledAt = new Date();
      await tx.trip.updateMany({
        where: {
          id: { in: input.tripIds },
        },
        data: {
          payoutStatus: 'SETTLED',
          settledPayoutAt: settledAt,
          payoutBatchId: batch.id,
        },
      });

      // 4. Fetch the full batch with items and trips
      const fullBatch = await tx.driverPayoutBatch.findUnique({
        where: { id: batch.id },
        include: {
          items: {
            include: {
              driver: {
                select: {
                  id: true,
                  fullName: true,
                  driverCode: true,
                },
              },
            },
          },
          trips: {
            select: {
              id: true,
              code: true,
              walletCreditAmount: true,
              driverId: true,
            },
          },
        },
      });

      return {
        id: fullBatch.id,
        batchNumber: fullBatch.batchNumber,
        settledByAdminId: fullBatch.settledByAdminId,
        totalAmount: fullBatch.totalAmount,
        tripsCount: fullBatch.tripsCount,
        driversCount: fullBatch.driversCount,
        idempotencyKey: fullBatch.idempotencyKey,
        notes: fullBatch.notes,
        settledAt: fullBatch.settledAt,
        createdAt: fullBatch.createdAt,
        updatedAt: fullBatch.updatedAt,
        items: (fullBatch.items || []).map((item: any) => ({
          id: item.id,
          payoutBatchId: item.payoutBatchId,
          driverId: item.driverId,
          amount: item.amount,
          tripsCount: item.tripsCount,
          createdAt: item.createdAt,
          driver: item.driver
            ? {
                id: item.driver.id,
                fullName: item.driver.fullName,
                driverCode: item.driver.driverCode,
              }
            : undefined,
        })),
        trips: (fullBatch.trips || []).map((trip: any) => ({
          id: trip.id,
          code: trip.code,
          walletCreditAmount: trip.walletCreditAmount,
          driverId: trip.driverId,
        })),
      };
    });
  }
}


