import { Prisma, PrismaClient } from '@prisma/client';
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
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
      if (companyChart) return companyChart;
    }

    // Fall back to default global chart
    return this.prisma.clientPriceChart.findFirst({
      where: { isDefault: true, isActive: true },
      include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
    });
  }

  async upsertClientPriceChart(companyId: string | null, dto: UpsertClientPriceChartDto) {
    return this.prisma.$transaction(async (tx) => {
      let chart;
      if (companyId) {
        chart = await tx.clientPriceChart.upsert({
          where: { companyId },
          update: { name: dto.name, isDefault: false, isActive: true },
          create: { name: dto.name, companyId, isDefault: false, isActive: true },
        });
      } else {
        const existingDefault = await tx.clientPriceChart.findFirst({
          where: { isDefault: true },
        });
        if (existingDefault) {
          chart = await tx.clientPriceChart.update({
            where: { id: existingDefault.id },
            data: { name: dto.name, isActive: true },
          });
        } else {
          chart = await tx.clientPriceChart.create({
            data: { name: dto.name, isDefault: true, isActive: true },
          });
        }
      }

      // Recreate bands
      await tx.clientPriceChartBand.deleteMany({ where: { chartId: chart.id } });
      await tx.clientPriceChartBand.createMany({
        data: dto.bands.map((b) => ({
          chartId: chart.id,
          minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
          maxDistanceKm: b.maxDistanceKm ? new Prisma.Decimal(b.maxDistanceKm) : null,
          ratePerKm: new Prisma.Decimal(b.ratePerKm),
          baseFare: new Prisma.Decimal(b.baseFare ?? 0),
        })),
      });

      return tx.clientPriceChart.findUnique({
        where: { id: chart.id },
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
    });
  }

  async findActiveDriverPayoutChart() {
    return this.prisma.driverPayoutChart.findFirst({
      where: { isActive: true },
      include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
    });
  }

  async upsertDriverPayoutChart(dto: UpsertDriverPayoutChartDto) {
    return this.prisma.$transaction(async (tx) => {
      const activeChart = await tx.driverPayoutChart.findFirst({
        where: { isActive: true },
      });

      let chart;
      if (activeChart) {
        chart = await tx.driverPayoutChart.update({
          where: { id: activeChart.id },
          data: { name: dto.name },
        });
      } else {
        chart = await tx.driverPayoutChart.create({
          data: { name: dto.name, isActive: true },
        });
      }

      await tx.driverPayoutChartBand.deleteMany({ where: { chartId: chart.id } });
      await tx.driverPayoutChartBand.createMany({
        data: dto.bands.map((b) => ({
          chartId: chart.id,
          minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
          maxDistanceKm: b.maxDistanceKm ? new Prisma.Decimal(b.maxDistanceKm) : null,
          standardRate: new Prisma.Decimal(b.standardRate),
          afterEightRate: new Prisma.Decimal(b.afterEightRate),
        })),
      });

      return tx.driverPayoutChart.findUnique({
        where: { id: chart.id },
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
    return this.prisma.companyCreditLimit.upsert({
      where: { companyId },
      update: {
        creditLimit: new Prisma.Decimal(creditLimit),
        updatedById: adminId,
      },
      create: {
        companyId,
        creditLimit: new Prisma.Decimal(creditLimit),
        usedCredit: new Prisma.Decimal(0),
        reservedCredit: new Prisma.Decimal(0),
        updatedById: adminId,
      },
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
}
