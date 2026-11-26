import { Prisma, PrismaClient } from '@prisma/client';
import {
  buildCompanyCreditSummary,
  notifyCreditLimitReachedOrExceeded,
  recordCompanyCreditLedger,
} from '@shared/credit/revolving-credit.helper.js';
import {
  PayoutCalculationResult,
  UpsertClientPriceChartDto,
  UpsertDriverPayoutChartDto,
} from '../types/price-charts.types.js';

export class PrismaPriceChartsRepository {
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
    distanceKm: number;
    isHeldForReview: boolean;
    holdReason: string | null;
    editorAdminId: string;
    editorRole: string;
    notes?: string;
    existingAuditLog: unknown;
  }) {
    const now = new Date();
    const amountDec = new Prisma.Decimal(params.outsourcedAmount);
    const existingLog = Array.isArray(params.existingAuditLog) ? params.existingAuditLog : [];
    const auditEntry = {
      type: 'OUTSOURCED_SHARE_UPDATE',
      outsourcedAmount: params.outsourcedAmount,
      notes: params.notes ?? null,
      editorAdminId: params.editorAdminId,
      editorRole: params.editorRole,
      timestamp: now.toISOString(),
    };

    return this.prisma.$transaction(async (tx) => {
      const snapshot = await tx.tripPayoutSnapshot.upsert({
        where: { tripId: params.tripId },
        update: {
          driverType: 'OUTSOURCED',
          distanceKm: new Prisma.Decimal(params.distanceKm),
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
          distanceKm: new Prisma.Decimal(params.distanceKm),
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

      await tx.tripCommercial.upsert({
        where: { tripId: params.tripId },
        update: {
          walletCreditAmount: amountDec,
          appliedDriverType: 'OUTSOURCED',
          payoutStatus: params.isHeldForReview ? 'HELD_FOR_REVIEW' : 'CREDITED',
          payoutHoldStatus: params.isHeldForReview ? 'PENDING_REVIEW' : 'APPROVED',
          payoutCreditedAt: params.isHeldForReview ? null : now,
        },
        create: {
          tripId: params.tripId,
          walletCreditAmount: amountDec,
          appliedDriverType: 'OUTSOURCED',
          payoutStatus: params.isHeldForReview ? 'HELD_FOR_REVIEW' : 'CREDITED',
          payoutHoldStatus: params.isHeldForReview ? 'PENDING_REVIEW' : 'APPROVED',
          payoutCreditedAt: params.isHeldForReview ? null : now,
        },
      });

      await tx.trip.update({
        where: { id: params.tripId },
        data: {
          editAuditLog: [...existingLog, auditEntry] as unknown as Prisma.InputJsonValue,
        },
      });

      return snapshot;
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
