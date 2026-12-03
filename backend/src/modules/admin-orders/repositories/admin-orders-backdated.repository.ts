import { creditEligibleOutsourcedShare } from '@shared/payout/outsourced-share.repository';
import crypto from 'crypto';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { Prisma, PrismaClient, TripPayoutHoldStatus, TripPayoutStatus, TripStatus } from '@prisma/client';
import {
  BackdatedReviewItemDto,
  BackdatedTripRecord,
  CreateBackdatedTripDto,
} from '../types/admin-orders.dispatch.types';

export async function createBackdatedTripRecord(
  prisma: PrismaClient,
  dto: CreateBackdatedTripDto,
  creatorAdminId: string,
): Promise<BackdatedReviewItemDto> {
  const scheduledAt = dto.scheduledAt instanceof Date ? dto.scheduledAt : new Date(dto.scheduledAt);
  const dateStr = scheduledAt.toISOString().slice(0, 10).replace(/-/g, '');
  const tripCode = `OFF-${dateStr}-${crypto.randomInt(1000, 10000)}`;

  const odometerDistanceKm = Number((dto.endOdometerReading - dto.startOdometerReading).toFixed(2));
  const tripAmount = Number(dto.tripAmount ?? 0);
  const driverSplitPercent = Number(dto.driverSplitPercent ?? 70);
  const companySplitPercent = 100 - driverSplitPercent;
  const walletCreditAmount = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2));
  const companyShareAmount = Number((tripAmount - walletCreditAmount).toFixed(2));

  const created = await prisma.$transaction(async (tx) => {
    return tx.trip.create({
      data: {
        code: tripCode,
        driverId: dto.driverId,
        status: TripStatus.CLOSED,
        entityType: 'B2B',
        category: dto.category ?? 'DELIVERY',
        scheduledAt,
        pickupRegionId: dto.pickupRegionId ?? null,
        company: dto.clientName,
        notes: dto.justification,
        isBackdated: true,
        manualEvidence: true,
        creatorAdminId,
        backdatedJustification: dto.justification,
        backdatedEvidencePhotos:
          dto.evidencePhotos && dto.evidencePhotos.length > 0
            ? (dto.evidencePhotos as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        route: {
          create: {
            pickupLatitude: new Prisma.Decimal(dto.pickupLatitude ?? 0),
            pickupLongitude: new Prisma.Decimal(dto.pickupLongitude ?? 0),
            destinationLatitude: new Prisma.Decimal(dto.dropLatitude ?? 0),
            destinationLongitude: new Prisma.Decimal(dto.dropLongitude ?? 0),
            pickupAddress: dto.pickupAddress,
            dropAddress: dto.dropAddress,
            routeShortLabel: `${dto.pickupAddress.slice(0, 30)} -> ${dto.dropAddress.slice(0, 30)}`,
            vehicleNeeded: dto.vehicleNeeded,
            distanceKm: new Prisma.Decimal(odometerDistanceKm),
            etaMinutes: 0,
          },
        },
        contact: {
          create: {
            contactName: dto.contactPersonName,
            contactPhone: dto.contactPersonPhone,
            contactCompanyLabel: dto.clientName,
          },
        },
        execution: {
          create: {
            startOdometerReading: new Prisma.Decimal(dto.startOdometerReading),
            endOdometerReading: new Prisma.Decimal(dto.endOdometerReading),
            odometerDistanceKm: new Prisma.Decimal(odometerDistanceKm),
            startedAt: scheduledAt,
            completedAt: scheduledAt,
            endedAt: scheduledAt,
          },
        },
        closure: {
          create: {
            outcome: 'COMPLETED',
            closedBy: 'ADMIN',
            closureNote: dto.justification,
            closureNotedAt: new Date(),
          },
        },
        commercial: {
          create: {
            tripAmount: new Prisma.Decimal(tripAmount),
            driverSplitPercent: new Prisma.Decimal(driverSplitPercent),
            companySplitPercent: new Prisma.Decimal(companySplitPercent),
            companyShareAmount: new Prisma.Decimal(companyShareAmount),
            walletCreditAmount: new Prisma.Decimal(walletCreditAmount),
            payoutStatus: TripPayoutStatus.HELD_FOR_REVIEW,
            payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW,
          },
        },
      },
      include: {
        driver: { select: { id: true, driverCode: true, user: { select: { fullName: true } } } },
        route: true,
        execution: true,
        commercial: true,
      },
    });
  });

  return {
    id: created.id,
    code: created.code,
    status: created.status,
    isBackdated: created.isBackdated,
    manualEvidence: created.manualEvidence,
    reviewStatus: 'PENDING_REVIEW',
    creatorAdminId: created.creatorAdminId,
    backdatedApprovedById: created.backdatedApprovedById,
    backdatedRejectedById: created.backdatedRejectedById,
    justification: created.backdatedJustification,
    rejectionReason: created.backdatedRejectionReason,
    evidencePhotos: Array.isArray(created.backdatedEvidencePhotos)
      ? (created.backdatedEvidencePhotos as string[])
      : [],
    scheduledAt: created.scheduledAt.toISOString(),
    startOdometerReading: Number(created.execution?.startOdometerReading ?? 0),
    endOdometerReading: Number(created.execution?.endOdometerReading ?? 0),
    odometerDistanceKm: Number(created.execution?.odometerDistanceKm ?? 0),
    vehicleNeeded: created.route?.vehicleNeeded ?? dto.vehicleNeeded,
    driver: {
      id: created.driver.id,
      driverCode: created.driver.driverCode,
      fullName: created.driver.user.fullName ?? '',
    },
    createdAt: created.createdAt.toISOString(),
  };
}

export async function findPendingBackdatedReviews(
  prisma: PrismaClient,
  page: number,
  limit: number,
  regionIds?: string[],
): Promise<{ items: BackdatedReviewItemDto[]; total: number }> {
  const where: Prisma.TripWhereInput = {
    ...(regionIds ? { pickupRegionId: { in: regionIds } } : {}),
    isBackdated: true,
    backdatedApprovedById: null,
    backdatedRejectedById: null,
  };
  const skip = (page - 1) * limit;

  const [rows, total] = await Promise.all([
    prisma.trip.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        driver: { select: { id: true, driverCode: true, user: { select: { fullName: true } } } },
        route: true,
        execution: true,
      },
    }),
    prisma.trip.count({ where }),
  ]);

  const items: BackdatedReviewItemDto[] = rows.map((row) => ({
    id: row.id,
    code: row.code,
    status: row.status,
    isBackdated: row.isBackdated,
    manualEvidence: row.manualEvidence,
    reviewStatus: 'PENDING_REVIEW',
    creatorAdminId: row.creatorAdminId,
    backdatedApprovedById: row.backdatedApprovedById,
    backdatedRejectedById: row.backdatedRejectedById,
    justification: row.backdatedJustification,
    rejectionReason: row.backdatedRejectionReason,
    evidencePhotos: Array.isArray(row.backdatedEvidencePhotos)
      ? (row.backdatedEvidencePhotos as string[])
      : [],
    scheduledAt: row.scheduledAt.toISOString(),
    startOdometerReading: row.execution?.startOdometerReading != null ? Number(row.execution.startOdometerReading) : null,
    endOdometerReading: row.execution?.endOdometerReading != null ? Number(row.execution.endOdometerReading) : null,
    odometerDistanceKm: row.execution?.odometerDistanceKm != null ? Number(row.execution.odometerDistanceKm) : null,
    vehicleNeeded: row.route?.vehicleNeeded ?? '',
    driver: {
      id: row.driver.id,
      driverCode: row.driver.driverCode,
      fullName: row.driver.user.fullName ?? '',
    },
    createdAt: row.createdAt.toISOString(),
  }));

  return { items, total };
}

export async function approveBackdatedTripAtomic(
  prisma: PrismaClient,
  tripId: string,
  approverStaffId: string,
): Promise<BackdatedTripRecord> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.trip.update({
      where: { id: tripId },
      data: { backdatedApprovedById: approverStaffId },
      select: {
        id: true,
        code: true,
        isBackdated: true,
        driver: { select: { driverType: true } },
        creatorAdminId: true,
        backdatedApprovedById: true,
        backdatedRejectedById: true,
        backdatedRejectionReason: true,
      },
    });

    const { driver, ...reviewedTrip } = updated;
    if (driver?.driverType === 'OUTSOURCED') {
      await creditEligibleOutsourcedShare(tx, tripId, new Date());
      return reviewedTrip;
    }

    await tx.tripCommercial.updateMany({
      where: { tripId, payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW },
      data: {
        payoutHoldStatus: TripPayoutHoldStatus.APPROVED,
        payoutStatus: TripPayoutStatus.CREDITED,
      },
    });

    return reviewedTrip;
  });
}

export async function rejectBackdatedTripAtomic(
  prisma: PrismaClient,
  tripId: string,
  reviewerStaffId: string,
  reason: string,
): Promise<BackdatedTripRecord> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.trip.update({
      where: { id: tripId },
      data: {
        backdatedRejectedById: reviewerStaffId,
        backdatedRejectionReason: reason,
      },
      select: {
        id: true,
        code: true,
        isBackdated: true,
        creatorAdminId: true,
        backdatedApprovedById: true,
        backdatedRejectedById: true,
        backdatedRejectionReason: true,
      },
    });

    await tx.tripCommercial.updateMany({
      where: { tripId },
      data: {
        payoutHoldStatus: TripPayoutHoldStatus.REJECTED,
        payoutStatus: TripPayoutStatus.NONE,
      },
    });

    return updated;
  });
}

export async function findReviewerAdminUserIds(
  prisma: PrismaClient,
  excludeAdminId: string,
): Promise<string[]> {
  const admins = await prisma.admin.findMany({
    where: {
      role: { in: [...STAFF_ROLE_GROUPS.ADMIN_LEVEL] },
      userId: { not: excludeAdminId },
    },
    select: { userId: true },
  });
  return admins.map((a) => a.userId);
}
