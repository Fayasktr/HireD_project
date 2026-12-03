import { Prisma, PrismaClient, type OutsourcedReviewStage } from '@prisma/client';
import { BadRequestError, ConflictError, ForbiddenError } from '@shared/errors/app.error';
import { creditEligibleOutsourcedShare, lockOutsourcedTrip } from '@shared/payout/outsourced-share.repository';
import { PRICE_CHARTS_ERRORS } from '../constants/price-charts.constants';
import {
  buildCompanyCreditSummary,
  notifyCreditLimitReachedOrExceeded,
  recordCompanyCreditLedger,
} from '@shared/credit/revolving-credit.helper';
import {
  PayoutCalculationResult,
  UpsertClientPriceChartDto,
  UpsertDriverPayoutChartDto,
} from '../types/price-charts.types';

export type IPriceChartsRepository = {
  findClientPriceChart(companyId?: string): ReturnType<PrismaPriceChartsRepository['findClientPriceChart']>;
  upsertClientPriceChart(companyId: string | null, dto: UpsertClientPriceChartDto): ReturnType<PrismaPriceChartsRepository['upsertClientPriceChart']>;
  findActiveDriverPayoutChart(): ReturnType<PrismaPriceChartsRepository['findActiveDriverPayoutChart']>;
  upsertDriverPayoutChart(dto: UpsertDriverPayoutChartDto): ReturnType<PrismaPriceChartsRepository['upsertDriverPayoutChart']>;
  findCompanyCreditLimit(companyId: string): ReturnType<PrismaPriceChartsRepository['findCompanyCreditLimit']>;
  upsertCompanyCreditLimit(companyId: string, creditLimit: number, adminId?: string): ReturnType<PrismaPriceChartsRepository['upsertCompanyCreditLimit']>;
  adjustReservedCredit(companyId: string, delta: number): ReturnType<PrismaPriceChartsRepository['adjustReservedCredit']>;
  saveTripPayoutSnapshot(data: PayoutCalculationResult): ReturnType<PrismaPriceChartsRepository['saveTripPayoutSnapshot']>;
  findTripPayoutSnapshot(tripId: string): ReturnType<PrismaPriceChartsRepository['findTripPayoutSnapshot']>;
  findDriverDetails(driverId: string): ReturnType<PrismaPriceChartsRepository['findDriverDetails']>;
  findTripWithDriver(tripId: string): ReturnType<PrismaPriceChartsRepository['findTripWithDriver']>;
  saveOutsourcedShareUpdate(params: Parameters<PrismaPriceChartsRepository['saveOutsourcedShareUpdate']>[0]): ReturnType<PrismaPriceChartsRepository['saveOutsourcedShareUpdate']>;
  saveStaffTripEvidence(params: Parameters<PrismaPriceChartsRepository['saveStaffTripEvidence']>[0]): ReturnType<PrismaPriceChartsRepository['saveStaffTripEvidence']>;
};

export class PrismaPriceChartsRepository implements IPriceChartsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findClientPriceChart(companyId?: string) {
    if (companyId) {
      const companyChart = await this.prisma.clientPriceChart.findFirst({
        where: { companyId, isActive: true },
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
      if (companyChart) return companyChart;
    }

    // fall back to default global chart
    return this.prisma.clientPriceChart.findFirst({
      where: { companyId: null, isDefault: true, isActive: true },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
    });
  }

  async upsertClientPriceChart(companyId: string | null, dto: UpsertClientPriceChartDto) {
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();
    return this.prisma.$transaction(async (tx) => {
      // deactivate previous active chart version
      await tx.clientPriceChart.updateMany({
        where: companyId
          ? { companyId, isActive: true }
          : { companyId: null, isDefault: true, isActive: true },
        data: { isActive: false },
      });

      return tx.clientPriceChart.create({
        data: {
          name: dto.name,
          companyId,
          isDefault: !companyId,
          isActive: true,
          pricingMode: dto.pricingMode ?? 'EXCESS_KM',
          effectiveFrom,
          bands: {
            create: dto.bands.map((b) => ({
              minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
              maxDistanceKm: b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null,
              ratePerKm: new Prisma.Decimal(b.ratePerKm),
              baseFare: new Prisma.Decimal(b.baseFare ?? 0),
            })),
          },
        },
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
    });
  }

  async findActiveDriverPayoutChart() {
    return this.prisma.driverPayoutChart.findFirst({
      where: { isActive: true },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
    });
  }

  async upsertDriverPayoutChart(dto: UpsertDriverPayoutChartDto) {
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();
    return this.prisma.$transaction(async (tx) => {
      // deactivate previous active payout chart version
      await tx.driverPayoutChart.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      return tx.driverPayoutChart.create({
        data: {
          name: dto.name,
          isActive: true,
          effectiveFrom,
          bands: {
            create: dto.bands.map((b) => ({
              minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
              maxDistanceKm: b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null,
              standardRate: new Prisma.Decimal(b.standardRate),
              afterEightRate: new Prisma.Decimal(b.afterEightRate),
            })),
          },
        },
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
    });
  }

  async findCompanyCreditLimit(companyId: string) {
    return this.prisma.companyCreditLimit.findUnique({
      where: { companyId },
    });
  }

  async upsertCompanyCreditLimit(companyId: string, creditLimit: number, adminId?: string) {
    const limit = new Prisma.Decimal(creditLimit);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.companyCreditLimit.findUnique({ where: { companyId } });
      const saved = await tx.companyCreditLimit.upsert({
        where: { companyId },
        update: { creditLimit: limit, updatedById: adminId },
        create: {
          companyId,
          creditLimit: limit,
          usedCredit: new Prisma.Decimal(0),
          reservedCredit: new Prisma.Decimal(0),
          updatedById: adminId,
        },
      });

      const before = existing
        ? { creditLimit: existing.creditLimit, usedCredit: existing.usedCredit, reservedCredit: existing.reservedCredit }
        : { creditLimit: new Prisma.Decimal(0), usedCredit: new Prisma.Decimal(0), reservedCredit: new Prisma.Decimal(0) };
      await recordCompanyCreditLedger(tx, {
        companyId,
        type: 'LIMIT_UPDATED',
        amount: limit,
        before,
        after: { creditLimit: limit, usedCredit: saved.usedCredit, reservedCredit: saved.reservedCredit },
        reason: 'Credit limit updated',
        actorAdminId: adminId,
      });
      await notifyCreditLimitReachedOrExceeded(tx, companyId, buildCompanyCreditSummary(saved));
      return saved;
    });
  }

  async adjustReservedCredit(companyId: string, delta: number) {
    return this.prisma.companyCreditLimit.upsert({
      where: { companyId },
      update: {
        reservedCredit: { increment: new Prisma.Decimal(delta) },
      },
      create: {
        companyId,
        creditLimit: new Prisma.Decimal(0),
        usedCredit: new Prisma.Decimal(0),
        reservedCredit: new Prisma.Decimal(Math.max(0, delta)),
      },
    });
  }

  async saveTripPayoutSnapshot(data: PayoutCalculationResult) {
    return this.prisma.tripPayoutSnapshot.upsert({
      where: { tripId: data.tripId },
      update: {
        driverType: data.driverType,
        distanceKm: new Prisma.Decimal(data.distanceKm),
        baseRate: new Prisma.Decimal(data.baseRate),
        applicablePercent: new Prisma.Decimal(data.applicablePercent),
        isAfterEightPm: data.isAfterEightPm,
        calculatedAmount: new Prisma.Decimal(data.calculatedAmount),
        outsourcedAmount: data.outsourcedAmount ? new Prisma.Decimal(data.outsourcedAmount) : null,
        isHeldForReview: data.isHeldForReview,
        holdReason: data.holdReason,
      },
      create: {
        tripId: data.tripId,
        driverType: data.driverType,
        distanceKm: new Prisma.Decimal(data.distanceKm),
        baseRate: new Prisma.Decimal(data.baseRate),
        applicablePercent: new Prisma.Decimal(data.applicablePercent),
        isAfterEightPm: data.isAfterEightPm,
        calculatedAmount: new Prisma.Decimal(data.calculatedAmount),
        outsourcedAmount: data.outsourcedAmount ? new Prisma.Decimal(data.outsourcedAmount) : null,
        isHeldForReview: data.isHeldForReview,
        holdReason: data.holdReason,
      },
    });
  }

  async findTripPayoutSnapshot(tripId: string) {
    return this.prisma.tripPayoutSnapshot.findUnique({
      where: { tripId },
    });
  }

  async findDriverDetails(driverId: string) {
    return this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        driverType: true,
        monthlySalary: true,
        salaryPayoutPercent: true,
      },
    });
  }

  async findTripWithDriver(tripId: string) {
    return this.prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        code: true,
        driverId: true,
        pickupRegionId: true,
        editAuditLog: true,
        driver: {
          select: {
            id: true,
            driverType: true,
          },
        },
        odometerVerification: {
          select: { odometerDistanceKm: true },
        },
        execution: {
          select: { startedAt: true },
        },
      },
    });
  }

  async saveOutsourcedShareUpdate(params: {
    tripId: string;
    outsourcedAmount: number;
    regionIds?: string[];
    isHeldForReview: boolean;
    holdReason: string | null;
    reviewStage: OutsourcedReviewStage | null;
    limit: number;
    editorAdminId: string;
    editorRole: string;
    notes?: string;
  }) {
    const now = new Date();
    const amountDec = new Prisma.Decimal(params.outsourcedAmount);
    const auditEntry = {
      type: 'OUTSOURCED_SHARE_UPDATE',
      outsourcedAmount: params.outsourcedAmount,
      notes: params.notes ?? null,
      editorAdminId: params.editorAdminId,
      editorRole: params.editorRole,
      timestamp: now.toISOString(),
    };

    return this.prisma.$transaction(async (tx) => {
      await lockOutsourcedTrip(tx, params.tripId);
      const trip = await tx.trip.findUniqueOrThrow({
        where: { id: params.tripId },
        select: {
          pickupRegionId: true, editAuditLog: true, status: true,
          driver: { select: { driverType: true } },
          commercial: { select: { payoutCreditedAt: true, payoutBatchId: true, payoutStatus: true } },
          odometerVerification: { select: { odometerDistanceKm: true } },
          payoutSnapshot: { select: { outsourcedAmount: true } },
        },
      });
      if (!trip.pickupRegionId || (params.regionIds && !params.regionIds.includes(trip.pickupRegionId))) {
        throw new ForbiddenError(PRICE_CHARTS_ERRORS.TRIP_REGION_FORBIDDEN);
      }
      if (trip.driver.driverType !== 'OUTSOURCED' ||
          ['CANCELLED', 'REASSIGNED', 'MISSED', 'FAILED', 'INTERRUPTED'].includes(trip.status) ||
          trip.commercial?.payoutCreditedAt || trip.commercial?.payoutBatchId || trip.commercial?.payoutStatus === 'CREDITED') {
        throw new ConflictError(PRICE_CHARTS_ERRORS.OUTSOURCED_SHARE_INELIGIBLE);
      }
      const previous = await tx.approvalRequest.findFirst({
        where: { requestType: 'OUTSOURCED_PAYOUT', targetType: 'TRIP', targetId: params.tripId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      if (previous?.status === 'PENDING') {
        throw new ConflictError(PRICE_CHARTS_ERRORS.OUTSOURCED_SHARE_PENDING);
      }

      const currentAmount = trip.payoutSnapshot?.outsourcedAmount;
      if (currentAmount && !currentAmount.equals(amountDec) && !params.notes?.trim()) {
        throw new BadRequestError(PRICE_CHARTS_ERRORS.OUTSOURCED_SHARE_REASON_REQUIRED);
      }

      const proposal = params.reviewStage || previous ? await tx.approvalRequest.create({
        data: {
          requestType: 'OUTSOURCED_PAYOUT',
          targetType: 'TRIP',
          targetId: params.tripId,
          requestedById: params.editorAdminId,
          payloadJson: { outsourcedAmount: params.outsourcedAmount, notes: params.notes ?? null },
          outsourcedReviewStage: params.reviewStage,
          outsourcedThreshold: params.limit,
          status: params.reviewStage ? 'PENDING' : 'APPROVED',
        },
      }) : null;
      const distanceKm = trip.odometerVerification?.odometerDistanceKm ?? 0;
      const existingLog = Array.isArray(trip.editAuditLog) ? trip.editAuditLog : [];
      const snapshot = await tx.tripPayoutSnapshot.upsert({
        where: { tripId: params.tripId },
        update: {
          driverType: 'OUTSOURCED',
          distanceKm: distanceKm,
          baseRate: amountDec,
          applicablePercent: new Prisma.Decimal(100),
          calculatedAmount: amountDec,
          outsourcedAmount: amountDec,
          isHeldForReview: params.isHeldForReview,
          holdReason: params.holdReason,
          releasedById: params.isHeldForReview ? null : params.editorAdminId,
          releasedAt: params.isHeldForReview ? null : now,
        },
        create: {
          tripId: params.tripId,
          driverType: 'OUTSOURCED',
          distanceKm: distanceKm,
          baseRate: amountDec,
          applicablePercent: new Prisma.Decimal(100),
          isAfterEightPm: false,
          calculatedAmount: amountDec,
          outsourcedAmount: amountDec,
          isHeldForReview: params.isHeldForReview,
          holdReason: params.holdReason,
          releasedById: params.isHeldForReview ? null : params.editorAdminId,
          releasedAt: params.isHeldForReview ? null : now,
        },
      });

      const commercial = {
        walletCreditAmount: amountDec,
        appliedDriverType: 'OUTSOURCED' as const,
      };
      await tx.tripCommercial.upsert({
        where: { tripId: params.tripId },
        update: commercial,
        create: { tripId: params.tripId, ...commercial },
      });

      await tx.trip.update({
        where: { id: params.tripId },
        data: {
          editAuditLog: [...existingLog, auditEntry] as unknown as Prisma.InputJsonValue,
        },
      });

      if (!params.isHeldForReview) await creditEligibleOutsourcedShare(tx, params.tripId, now);
      return { snapshot, approvalRequestId: params.reviewStage ? proposal?.id ?? null : null };
    });
  }

  async saveStaffTripEvidence(params: {
    tripId: string;
    startOdometerReading: number;
    endOdometerReading: number;
    odometerDistanceKm: number;
    startOdometerPhotoKey?: string;
    endOdometerPhotoKey?: string;
    vehiclePhotos?: string[];
    notes?: string;
    editorAdminId: string;
    existingAuditLog: unknown;
  }) {
    const now = new Date();
    const existingLog = Array.isArray(params.existingAuditLog) ? params.existingAuditLog : [];
    const auditEntry = {
      type: 'STAFF_EVIDENCE_ENTRY',
      startOdometerReading: params.startOdometerReading,
      endOdometerReading: params.endOdometerReading,
      odometerDistanceKm: params.odometerDistanceKm,
      notes: params.notes ?? null,
      editorAdminId: params.editorAdminId,
      timestamp: now.toISOString(),
    };

    return this.prisma.$transaction(async (tx) => {
      const verification = await tx.tripOdometerVerification.upsert({
        where: { tripId: params.tripId },
        create: {
          tripId: params.tripId,
          startOdometerReading: new Prisma.Decimal(params.startOdometerReading),
          startOdometerPhotoKey: params.startOdometerPhotoKey ?? null,
          endOdometerReading: new Prisma.Decimal(params.endOdometerReading),
          endOdometerPhotoKey: params.endOdometerPhotoKey ?? null,
          odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
          isDiscrepancyHeld: false,
          resolutionNote: params.notes ?? 'Evidence entered by staff',
          resolvedById: params.editorAdminId,
          resolvedAt: now,
        },
        update: {
          startOdometerReading: new Prisma.Decimal(params.startOdometerReading),
          startOdometerPhotoKey: params.startOdometerPhotoKey ?? null,
          endOdometerReading: new Prisma.Decimal(params.endOdometerReading),
          endOdometerPhotoKey: params.endOdometerPhotoKey ?? null,
          odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
          isDiscrepancyHeld: false,
          resolutionNote: params.notes ?? 'Evidence entered by staff',
          resolvedById: params.editorAdminId,
          resolvedAt: now,
        },
      });

      await tx.tripExecution.upsert({
        where: { tripId: params.tripId },
        create: {
          tripId: params.tripId,
          startOdometerReading: new Prisma.Decimal(params.startOdometerReading),
          startOdometerPhotoPath: params.startOdometerPhotoKey ?? null,
          endOdometerReading: new Prisma.Decimal(params.endOdometerReading),
          endOdometerPhotoPath: params.endOdometerPhotoKey ?? null,
          odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
          ...(params.vehiclePhotos
            ? { vehiclePhotos: params.vehiclePhotos as unknown as Prisma.InputJsonValue }
            : {}),
        },
        update: {
          startOdometerReading: new Prisma.Decimal(params.startOdometerReading),
          startOdometerPhotoPath: params.startOdometerPhotoKey ?? null,
          endOdometerReading: new Prisma.Decimal(params.endOdometerReading),
          endOdometerPhotoPath: params.endOdometerPhotoKey ?? null,
          odometerDistanceKm: new Prisma.Decimal(params.odometerDistanceKm),
          ...(params.vehiclePhotos
            ? { vehiclePhotos: params.vehiclePhotos as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });

      await tx.trip.update({
        where: { id: params.tripId },
        data: {
          manualEvidence: true,
          editAuditLog: [...existingLog, auditEntry] as unknown as Prisma.InputJsonValue,
        },
      });

      return verification;
    });
  }
}
