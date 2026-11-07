import { postDriverPayout, postTripEarning } from '../../financial-ledger/repositories/ledger-posting.repository.js';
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

import { Prisma, PrismaClient } from '@prisma/client';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  AdminDriverBankAccountRecord,
  CreateDriverPersistenceInput,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  IAdminDriversRepository,
  DriverOnboardingInspectionRecord,
  ReviewBankDocumentDto,
  UpdateDriverBankVerificationPersistence,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
  ImpactedUpcomingTripDto,
  DriverOngoingTripDetailDto,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  DriverDirectoryQueryDto,
  AdminDriverListItemDto,
  REQUIRED_KYC_SLOTS,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  DriverDocumentItemDto,
  DriverOnboardingSummaryDto,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  PendingCreditedTripDto,
  CreatePayoutBatchPersistenceInput,
  DriverPayoutBatchWithRelations,
  AdminDriverAvailabilityDto,
} from '../types/admin-drivers.types.js';
import { DuplicateError, NotFoundError, BadRequestError, ConflictError } from '../../../shared/errors/app.error.js';
import {
  normalizeFieldRejectionReasons,
  normalizeRejectedFields,
} from '../../../shared/driver-bank/index.js';

const DRIVER_TIME_ZONE = 'Asia/Kolkata';

function toDriverCalendarDate(value: Date): string {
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

const DRIVER_VEHICLE_CAPABILITIES = new Set(['CAR', 'PICKUP', 'VAN', 'TRAVELLER']);
const SYNTHETIC_EMAIL_SUFFIX = '@noemail.hired.internal';

function toSyntheticEmail(phone: string): string {
  return `${phone.replace(/\D/g, '')}${SYNTHETIC_EMAIL_SUFFIX}`;
}

function resolveStoredEmail(email: string | null | undefined, phone: string): string {
  if (email && email.trim().length > 0) return email.trim().toLowerCase();
  return toSyntheticEmail(phone);
}

function mapApiEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  return email.endsWith(SYNTHETIC_EMAIL_SUFFIX) ? null : email;
}

function toVehicleTypes(vehicleType: string | null | undefined): string[] {
  if (!vehicleType) return [];
  const normalized = vehicleType.trim().toUpperCase();
  return DRIVER_VEHICLE_CAPABILITIES.has(normalized) ? [normalized] : [];
}

function fromVehicleTypes(vehicleTypes: string[] | null | undefined): string | null {
  return vehicleTypes?.[0] ?? null;
}

const driverUserInclude = {
  user: {
    select: {
      fullName: true,
      email: true,
      phone: true,
      passwordHash: true,
    },
  },
} as const;

const driverNameSelect = {
  id: true,
  driverCode: true,
  user: { select: { fullName: true } },
} as const;

export class PrismaAdminDriversRepository implements IAdminDriversRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  private mapToEntity(record: any): AdminDriverEntity {
    return new AdminDriverEntity({
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.user?.fullName ?? '',
      email: mapApiEmail(record.user?.email),
      phone: record.user?.phone ?? '',
      passwordHash: record.user?.passwordHash ?? '',
      zone: record.zone,
      pincode: record.pincode,
      locality: record.locality,
      vehicleType: fromVehicleTypes(record.vehicleTypes),
      vehicleNumber: null,
      vehicleModel: null,
      profileImageUrl: record.profileImageUrl ?? null,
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

  private mapUpcomingTrip(r: any): ImpactedUpcomingTripDto {
    return {
      tripId: r.id,
      tripCode: r.code,
      scheduledAt: r.scheduledAt,
      pickupAddress: r.route?.pickupAddress ?? '',
      dropAddress: r.route?.dropAddress ?? '',
      company: r.company,
      etaMinutes: r.route?.etaMinutes ?? 0,
      distanceKm: Number(r.route?.distanceKm ?? 0),
      vehicleNeeded: r.route?.vehicleNeeded ?? null,
    };
  }

  private mapDriverName(driver: any): { id: string; fullName: string; driverCode: string } | undefined {
    if (!driver) return undefined;
    return {
      id: driver.id,
      fullName: driver.user?.fullName ?? '',
      driverCode: driver.driverCode,
    };
  }

  private mapPayoutBatch(record: any): DriverPayoutBatchWithRelations {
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
        driver: this.mapDriverName(item.driver),
      })),
      trips: (record.tripCommercials || []).map((commercial: any) => ({
        id: commercial.trip?.id ?? commercial.tripId,
        code: commercial.trip?.code,
        walletCreditAmount: commercial.walletCreditAmount,
        driverId: commercial.trip?.driverId,
      })),
    };
  }

  // ==============================================================================
  // ADM-007 Walk-in Registration Queries
  // ==============================================================================

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findFirst({
      where: { user: { phone } },
      include: driverUserInclude,
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findFirst({
      where: { user: { email: email.toLowerCase().trim() } },
      include: driverUserInclude,
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { driverCode },
      include: driverUserInclude,
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    try {
      const record = await this.db.driver.create({
        data: {
          driverCode: data.driverCode,
          zone: data.zone,
          vehicleTypes: toVehicleTypes(data.vehicleType),
          status: data.status,
          user: {
            create: {
              fullName: data.fullName,
              email: resolveStoredEmail(data.email, data.phone),
              phone: data.phone,
              passwordHash: data.passwordHash,
              status: 'ACTIVE',
            },
          },
        },
        include: driverUserInclude,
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
      include: driverUserInclude,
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
      include: driverUserInclude,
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
      include: {
        route: true,
      },
      orderBy: {
        scheduledAt: 'asc',
      },
    });

    return records.map((r: any) => this.mapUpcomingTrip(r));
  }

  public async findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null> {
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
        this.mapUpcomingTrip(r)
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
        },
        include: driverUserInclude,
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
    const { page, limit, status, vehicleType, zone, search, sortBy, sortOrder, onboardingQueue } =
      query;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (onboardingQueue) {
      if (status === 'CORRECTIONS') {
        where.status = { in: [...ONBOARDING_QUEUE_STATUSES] };
        where.documents = {
          some: { status: DriverDocumentStatus.RE_UPLOADED },
        };
      } else if (status) {
        where.status = status;
      } else {
        where.status = { in: [...ONBOARDING_QUEUE_STATUSES] };
      }
    } else if (status === 'CORRECTIONS') {
      where.documents = {
        some: { status: DriverDocumentStatus.RE_UPLOADED },
      };
    } else if (status) {
      where.status = status;
    }

    if (!onboardingQueue) {
      where.AND = [
        { status: DriverStatus.ACTIVE },
        { documents: { every: { status: DriverDocumentStatus.APPROVED } } },
        ...ONBOARDING_DOCUMENT_SLOTS.map((slot) => ({
          documents: { some: { ...slot, status: DriverDocumentStatus.APPROVED } },
        })),
      ];
    }

    if (vehicleType) {
      const normalized = vehicleType.trim().toUpperCase();
      if (DRIVER_VEHICLE_CAPABILITIES.has(normalized)) {
        where.vehicleTypes = { has: normalized };
      } else {
        where.vehicleTypes = { has: '__NO_MATCH__' };
      }
    }

    if (zone) {
      where.zone = {
        equals: zone,
        mode: 'insensitive',
      };
    }

    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { user: { fullName: { contains: term, mode: 'insensitive' } } },
        { user: { phone: { contains: term } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { driverCode: { contains: term, mode: 'insensitive' } },
      ];
    }

    const orderBy =
      sortBy === 'fullName'
        ? { user: { fullName: sortOrder } }
        : { [sortBy]: sortOrder };

    const [
      total,
      records,
      pendingVerification,
      onBoardings,
      reUploads,
    ] = await Promise.all([
      this.db.driver.count({ where }),
      this.db.driver.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          ...driverUserInclude,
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
              scheduledAt: true,
            },
          },
          unavailableDates: {
            select: {
              unavailableDate: true,
            },
            orderBy: {
              unavailableDate: 'asc',
            },
          },
        },
      }),
      // PENDING_REVIEW includes drivers who re-uploaded and await admin again.
      this.db.driver.count({
        where: { status: DriverStatus.PENDING_REVIEW },
      }),
      this.db.driver.count({
        where: { status: DriverStatus.PENDING_ONBOARDING },
      }),
      // Admin rejected ≥1 doc — driver must upload again.
      this.db.driver.count({
        where: {
          status: { in: [...ONBOARDING_QUEUE_STATUSES] },
          documents: {
            some: {
              status: DriverDocumentStatus.REJECTED,
            },
          },
        },
      }),
    ]);

    const drivers: AdminDriverListItemDto[] = records.map((record: any) => {
      const docsBySlot = new Map<string, any>();
      for (const doc of record.documents || []) {
        docsBySlot.set(doc.documentType + '_' + doc.side, doc);
      }

      let approvedCount = 0;
      let pendingCount = 0;
      let rejectedCount = 0;
      for (const slot of ONBOARDING_DOCUMENT_SLOTS) {
        const doc = docsBySlot.get(slot.documentType + '_' + slot.side);
        if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) {
          continue;
        }
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedCount++;
        } else if (doc.status === DriverDocumentStatus.REJECTED) {
          rejectedCount++;
        } else if (
          doc.status === DriverDocumentStatus.PENDING_REVIEW ||
          doc.status === DriverDocumentStatus.UPLOADED ||
          doc.status === DriverDocumentStatus.RE_UPLOADED
        ) {
          pendingCount++;
        }
      }

      const isFullyCompliant = approvedCount === ONBOARDING_DOCUMENT_SLOTS.length;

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

      const unavailableDates: string[] = (record.unavailableDates || []).map((u: any) =>
        u.unavailableDate instanceof Date
          ? u.unavailableDate.toISOString().slice(0, 10)
          : String(u.unavailableDate).slice(0, 10)
      );

      const tripAssignedDates: string[] = Array.from(
        new Set<string>(
          trips
            .filter((t: any) => t.status === 'ASSIGNED' && t.scheduledAt)
            .map((t: any) =>
              t.scheduledAt instanceof Date
                ? toDriverCalendarDate(t.scheduledAt)
                : String(t.scheduledAt).slice(0, 10)
            )
        )
      );

      return {
        id: record.id,
        driverCode: record.driverCode,
        fullName: record.user?.fullName ?? '',
        phone: record.user?.phone ?? '',
        email: mapApiEmail(record.user?.email),
        status: record.status as DriverStatus,
        zone: record.zone,
        pincode: record.pincode,
        locality: record.locality,
        vehicleType: fromVehicleTypes(record.vehicleTypes),
        vehicleNumber: null,
        vehicleModel: null,
        profileImageUrl: record.profileImageUrl ?? null,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        documents,
        kycSummary: {
          totalRequired: ONBOARDING_DOCUMENT_SLOTS.length,
          approvedCount,
          pendingCount,
          rejectedCount,
          isFullyCompliant,
        },
        fleetStats: {
          hasOngoingTrip,
          activeTripsCount,
          completedTripsCount,
        },
        unavailableDates,
        tripAssignedDates,
      };
    });

    const summary: DriverOnboardingSummaryDto = {
      pending_verification: pendingVerification,
      on_boardings: onBoardings,
      're-uploads': reUploads,
    };

    return { drivers, total, summary };
  }

  public async findDriverWithAllDocuments(
    driverId: string
  ): Promise<DriverOnboardingInspectionRecord | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      include: {
        ...driverUserInclude,
        bankAccount: {
          select: {
            accountHolderName: true,
            accountNumber: true,
            ifscCode: true,
            bankName: true,
            verificationStatus: true,
            rejectedFields: true,
            rejectionReason: true,
            fieldRejectionReasons: true,
            reviewedAt: true,
          },
        },
        documents: {
          orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
        },
      },
    });

    if (!record) {
      return null;
    }

    const driver = this.mapToEntity(record);
    const documents = (record.documents || [])
      .filter((doc: any) => Object.values(DriverDocumentType).includes(doc.documentType))
      .map((doc: any) => this.mapDocumentToEntity(doc));
    const passbook = record.documents?.find((doc: any) => doc.documentType === 'PASSBOOK' && doc.side === 'SINGLE');
    const bank = record.bankAccount;
    const isRejected = bank?.verificationStatus === 'REJECTED';

    return {
      driver,
      documents,
      bankAccount: bank
        ? {
            accountHolderName: bank.accountHolderName ?? null,
            accountNumber: bank.accountNumber ?? null,
            ifscCode: bank.ifscCode ?? null,
            bankName: bank.bankName ?? null,
            verificationStatus: bank.verificationStatus ?? null,
            rejectedFields: isRejected
              ? (normalizeRejectedFields(bank.rejectedFields) as AdminDriverBankAccountRecord['rejectedFields'])
              : [],
            rejectionReason: isRejected ? bank.rejectionReason ?? null : null,
            fieldRejectionReasons: isRejected
              ? (normalizeFieldRejectionReasons(
                  bank.fieldRejectionReasons
                ) as AdminDriverBankAccountRecord['fieldRejectionReasons'])
              : null,
            reviewedAt: bank.reviewedAt ? bank.reviewedAt.toISOString() : null,
          }
        : null,
      bankDocument: passbook ? {
        id: passbook.id,
        documentType: 'PASSBOOK',
        side: DriverDocumentSide.SINGLE,
        objectKey: passbook.objectKey,
        status: passbook.status,
        originalFileName: passbook.originalFileName,
        contentType: passbook.contentType,
        sizeBytes: passbook.sizeBytes,
        submittedAt: passbook.submittedAt,
        reviewedAt: passbook.reviewedAt,
        rejectionReason: passbook.rejectionReason,
      } : null,
    };
  }

  public async reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto,
    options: { syncBankAccount?: boolean } = { syncBankAccount: true }
  ): Promise<void> {
    const syncBankAccount = options.syncBankAccount !== false;
    await this.prisma.$transaction(async (tx) => {
      const driver = await tx.driver.findUnique({ where: { id: driverId }, select: { id: true } });
      if (!driver) throw new NotFoundError('Driver', driverId);
      const document = await tx.driverDocument.findUnique({
        where: { driverId_documentType_side: { driverId, documentType: 'PASSBOOK', side: 'SINGLE' } },
      });
      if (!document) throw new NotFoundError('Bank document', driverId);
      if (!document.objectKey || document.status === 'PENDING_UPLOAD') {
        throw new BadRequestError('Bank document must be uploaded before review');
      }
      const reviewedAt = new Date();
      const updated = await tx.driverDocument.updateMany({
        where: { id: document.id, objectKey: document.objectKey, updatedAt: document.updatedAt },
        data: {
          status: dto.status,
          rejectionReason: dto.status === DriverDocumentStatus.REJECTED ? dto.rejectionReason!.trim() : null,
          reviewedAt,
        },
      });
      if (updated.count !== 1) throw new ConflictError('Bank document changed during review. Refresh and try again.');

      // Keep bank account verification in sync with passbook review decisions
      // (skipped when bank desk already persisted verificationStatus).
      if (!syncBankAccount) return;

      const bank = await tx.driverBankAccount.findUnique({ where: { driverId } });
      if (bank) {
        await tx.driverBankAccount.update({
          where: { driverId },
          data: {
            verificationStatus: dto.status === DriverDocumentStatus.APPROVED ? 'APPROVED' : 'REJECTED',
            rejectedFields:
              dto.status === DriverDocumentStatus.REJECTED ? ['PASSBOOK'] : [],
            rejectionReason:
              dto.status === DriverDocumentStatus.REJECTED
                ? dto.rejectionReason!.trim()
                : null,
            fieldRejectionReasons:
              dto.status === DriverDocumentStatus.REJECTED
                ? { PASSBOOK: dto.rejectionReason!.trim() }
                : Prisma.DbNull,
            reviewedAt,
          },
        });
      }
    });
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

      // Invariant: review only uploaded slots. Do not upsert — Prisma validates
      // create args even when the row exists, and objectKey is required on create.
      for (const r of reviews) {
        const existingDoc = driverRecord.documents?.find(
          (d: any) => d.documentType === r.documentType && d.side === r.side
        );
        if (!existingDoc || !existingDoc.objectKey || existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD) {
          throw new BadRequestError(
            'Cannot ' +
              (r.status === DriverDocumentStatus.APPROVED ? 'approve' : 'review') +
              ' document ' +
              r.documentType +
              ' (' +
              r.side +
              ') because it has not been uploaded yet.'
          );
        }
      }

      const now = new Date();
      let reviewsAppliedCount = 0;

      for (const r of reviews) {
        await tx.driverDocument.update({
          where: {
            driverId_documentType_side: {
              driverId,
              documentType: r.documentType,
              side: r.side,
            },
          },
          data: {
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
              select: driverNameSelect,
            },
          },
        },
        tripCommercials: {
          select: {
            tripId: true,
            walletCreditAmount: true,
            trip: {
              select: {
                id: true,
                code: true,
                driverId: true,
              },
            },
          },
        },
      },
    });

    if (!record) return null;
    return this.mapPayoutBatch(record);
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
      commercial: {
        walletCreditAmount: { gt: 0 },
        payoutBatchId: null,
        OR: [
          { payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN'] } },
          { payoutStatus: null },
        ],
      },
    };

    if (driverIds && driverIds.length > 0) {
      whereClause.driverId = { in: driverIds };
    }

    const holds = await this.prisma.driverMonthlyPayout.findMany({ where: { onHold: true } });
    if (holds.length) whereClause.NOT = holds.map(hold => {
      const start = new Date(`${hold.month}-01T00:00:00.000Z`);
      const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
      return { driverId: hold.driverId, execution: { completedAt: { gte: start, lt: end } } };
    });
    const records = await this.db.trip.findMany({
      where: whereClause,
      select: {
        id: true,
        code: true,
        driverId: true,
        commercial: {
          select: {
            walletCreditAmount: true,
          },
        },
        driver: {
          select: driverNameSelect,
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
      driverFullName: r.driver?.user?.fullName,
      walletCreditAmount: Number(r.commercial?.walletCreditAmount ?? 0),
    }));
  }

  public async createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput
  ): Promise<DriverPayoutBatchWithRelations> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Discovery happens before this transaction. Revalidate the earnings and
        // driver totals in the same serializable snapshot used to settle them.
        const earnings = await tx.tripCommercial.findMany({
          where: {
            tripId: { in: input.tripIds },
            payoutBatchId: null,
            walletCreditAmount: { gt: 0 },
            OR: [
              { payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN'] } },
              { payoutStatus: null },
            ],
          },
          select: { tripId: true, walletCreditAmount: true, trip: { select: { driverId: true } } },
        });
        // Read hold state within the same serializable transaction as the payout claim.
        // This also protects against a hold being placed after initial discovery.
        const heldPeriods = await tx.driverMonthlyPayout.findMany({ where: { onHold: true } });
        for (const hold of heldPeriods) {
          const start = new Date(`${hold.month}-01T00:00:00.000Z`);
          const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
          const heldTrip = await tx.trip.findFirst({ where: {
            id: { in: input.tripIds }, driverId: hold.driverId,
            execution: { completedAt: { gte: start, lt: end } },
          }, select: { id: true } });
          if (heldTrip) throw new ConflictError('Payout includes a month that is on hold');
        }
        const totals = new Map<string, { amount: Prisma.Decimal; count: number }>();
        for (const earning of earnings) {
          const total = totals.get(earning.trip.driverId) ?? { amount: new Prisma.Decimal(0), count: 0 };
          total.amount = total.amount.plus(earning.walletCreditAmount!);
          total.count += 1;
          totals.set(earning.trip.driverId, total);
        }
        const totalAmount = [...totals.values()].reduce((sum, total) => sum.plus(total.amount), new Prisma.Decimal(0));
        if (
          earnings.length === 0 ||
          earnings.length !== input.tripIds.length ||
          input.tripsCount !== earnings.length ||
          input.driversCount !== totals.size ||
          input.items.length !== totals.size ||
          new Set(input.items.map((item) => item.driverId)).size !== totals.size ||
          !totalAmount.equals(input.totalAmount.toString()) ||
          input.items.some((item) => {
            const total = totals.get(item.driverId);
            return !total || total.count !== item.tripsCount || !total.amount.equals(item.amount.toString());
          })
        ) {
          throw new ConflictError('Driver earnings changed before settlement. Refresh and try again.');
        }

        // Legacy earnings must have their matching credit before a debit is posted.
        for (const earning of earnings) {
          await postTripEarning(tx, { id: earning.tripId, driverId: earning.trip.driverId }, earning.walletCreditAmount!);
        }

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

        await tx.driverPayoutBatchItem.createMany({
          data: input.items.map((item) => ({
            payoutBatchId: batch.id,
            driverId: item.driverId,
            amount: item.amount,
            tripsCount: item.tripsCount,
          })),
        });

        for (const item of input.items) {
          await postDriverPayout(tx, {
            batchId: batch.id, driverId: item.driverId, amount: item.amount.toString(),
            adminId: input.settledByAdminId,
          });
        }

        const settledAt = new Date();
        const claimed = await tx.tripCommercial.updateMany({
          where: {
            tripId: { in: input.tripIds },
            payoutBatchId: null,
          },
          data: {
            payoutStatus: 'SETTLED',
            settledPayoutAt: settledAt,
            payoutBatchId: batch.id,
          },
        });

        if (claimed.count !== input.tripIds.length) {
          throw new ConflictError('Driver earnings were already settled. Refresh and try again.');
        }

        const fullBatch = await tx.driverPayoutBatch.findUnique({
          where: { id: batch.id },
          include: {
            items: {
              include: {
                driver: {
                  select: driverNameSelect,
                },
              },
            },
            tripCommercials: {
              select: {
                tripId: true,
                walletCreditAmount: true,
                trip: {
                  select: {
                    id: true,
                    code: true,
                    driverId: true,
                  },
                },
              },
            },
          },
        });

        return this.mapPayoutBatch(fullBatch);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2034' || error.code === 'P2002')) {
        // A simultaneous request using the same key may have committed first.
        const existing = await this.findPayoutBatchByIdempotencyKey(input.idempotencyKey);
        if (existing) return existing;
        throw new ConflictError('Payout settlement conflicted with another request. Refresh and try again.');
      }
      throw error;
    }
  }

  public async findBankAccountByDriverId(driverId: string): Promise<AdminDriverBankAccountRecord | null> {
    const record = await this.db.driverBankAccount.findUnique({
      where: { driverId },
      select: {
        driverId: true,
        accountHolderName: true,
        accountNumber: true,
        ifscCode: true,
        verificationStatus: true,
        rejectedFields: true,
        rejectionReason: true,
        fieldRejectionReasons: true,
        reviewedAt: true,
        updatedAt: true,
      },
    });
    return record ? this.mapBankAccount(record) : null;
  }

  public async updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord> {
    const record = await this.db.driverBankAccount.update({
      where: { driverId },
      data: {
        verificationStatus: data.verificationStatus,
        rejectedFields: data.rejectedFields,
        rejectionReason: data.rejectionReason,
        fieldRejectionReasons: data.fieldRejectionReasons,
        reviewedAt: data.reviewedAt,
      },
      select: {
        driverId: true,
        accountHolderName: true,
        accountNumber: true,
        ifscCode: true,
        verificationStatus: true,
        rejectedFields: true,
        rejectionReason: true,
        fieldRejectionReasons: true,
        reviewedAt: true,
        updatedAt: true,
      },
    });
    return this.mapBankAccount(record);
  }

  private mapBankAccount(record: any): AdminDriverBankAccountRecord {
    return {
      driverId: record.driverId,
      accountHolderName: record.accountHolderName ?? null,
      accountNumber: record.accountNumber ?? null,
      ifscCode: record.ifscCode ?? null,
      verificationStatus: record.verificationStatus,
      rejectedFields: normalizeRejectedFields(record.rejectedFields) as AdminDriverBankAccountRecord['rejectedFields'],
      rejectionReason: record.rejectionReason ?? null,
      fieldRejectionReasons: normalizeFieldRejectionReasons(
        record.fieldRejectionReasons
      ) as AdminDriverBankAccountRecord['fieldRejectionReasons'],
      reviewedAt: record.reviewedAt ?? null,
      updatedAt: record.updatedAt,
    };
  }

  public async getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    const driver = await this.db.driver.findUnique({
      where: { id: driverId },
      select: { id: true, driverCode: true },
    });
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }
    const [unavailableRows, trips] = await Promise.all([
      this.db.driverAvailability.findMany({
        where: { driverId },
        orderBy: { unavailableDate: 'asc' },
        select: { unavailableDate: true },
      }),
      this.db.trip.findMany({
        where: { driverId, status: 'ASSIGNED' },
        orderBy: { scheduledAt: 'asc' },
        select: { scheduledAt: true },
      }),
    ]);

    const unavailableDates: string[] = unavailableRows.map((row: any) =>
      row.unavailableDate instanceof Date
        ? row.unavailableDate.toISOString().slice(0, 10)
        : String(row.unavailableDate).slice(0, 10)
    );

    const tripAssignedDates: string[] = Array.from(
      new Set<string>(
        trips.map((t: any) =>
          t.scheduledAt instanceof Date
            ? toDriverCalendarDate(t.scheduledAt)
            : String(t.scheduledAt).slice(0, 10)
        )
      )
    );

    return {
      driverId: driver.id,
      driverCode: driver.driverCode,
      unavailableDates,
      tripAssignedDates,
    };
  }
}
