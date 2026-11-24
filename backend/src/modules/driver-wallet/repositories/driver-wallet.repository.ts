import { Prisma, PrismaClient } from '@prisma/client';
import {
  WalletDriverProfile,
  WalletDriverType,
  WalletHeldTripRecord,
  WalletHoldStatus,
  WalletLedgerRecord,
  WalletSalaryAccrualRecord,
  WalletTripMetaRecord,
  WalletTripSnapshotMeta,
} from '../types/driver-wallet.types.js';

export interface IDriverWalletRepository {
  findDriverProfile(driverId: string): Promise<WalletDriverProfile | null>;
  findLedgerEntriesInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletLedgerRecord[]>;
  getNetBalanceBefore(driverId: string, before: Date): Promise<Prisma.Decimal>;
  sumTripEarnings(driverId: string, range?: { from: Date; to: Date }): Promise<Prisma.Decimal>;
  findLastCreditedAt(driverId: string): Promise<Date | null>;
  findTripsByIds(driverId: string, tripIds: string[]): Promise<WalletTripMetaRecord[]>;
  findHeldTripsInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletHeldTripRecord[]>;
  findSalaryAccruals(driverId: string, months: string[]): Promise<WalletSalaryAccrualRecord[]>;
  ensureSalaryAccrual(driverId: string, month: string, amount: Prisma.Decimal): Promise<void>;
}

const tripMetaSelect = {
  id: true,
  code: true,
  route: {
    select: {
      pickupAddress: true,
      dropAddress: true,
      routeShortLabel: true,
    },
  },
  commercial: {
    select: {
      payoutHoldStatus: true,
      walletCreditAmount: true,
    },
  },
  payoutSnapshot: {
    select: {
      id: true,
      baseRate: true,
      applicablePercent: true,
      calculatedAmount: true,
      outsourcedAmount: true,
      isAfterEightPm: true,
      isHeldForReview: true,
      releasedAt: true,
    },
  },
} as const;

function toDecimal(value: Prisma.Decimal | number | string | null | undefined): Prisma.Decimal {
  if (value === null || value === undefined) return new Prisma.Decimal(0);
  return new Prisma.Decimal(value);
}

function sumGroupedNet(rows: Array<{ type: string; _sum: { amount: Prisma.Decimal | null } }>): Prisma.Decimal {
  let net = new Prisma.Decimal(0);
  for (const row of rows) {
    const amount = toDecimal(row._sum.amount);
    net = row.type === 'CREDIT' ? net.plus(amount) : net.minus(amount);
  }
  return net;
}

function mapSnapshot(snap: any): WalletTripSnapshotMeta | null {
  if (!snap) return null;
  return {
    id: snap.id,
    baseRate: toDecimal(snap.baseRate),
    applicablePercent: toDecimal(snap.applicablePercent),
    calculatedAmount: toDecimal(snap.calculatedAmount),
    outsourcedAmount: snap.outsourcedAmount !== null && snap.outsourcedAmount !== undefined ? toDecimal(snap.outsourcedAmount) : null,
    isAfterEightPm: Boolean(snap.isAfterEightPm),
    isHeldForReview: Boolean(snap.isHeldForReview),
    releasedAt: snap.releasedAt ?? null,
  };
}

function mapTripMeta(record: any): WalletTripMetaRecord {
  return {
    id: record.id,
    code: record.code,
    pickupAddress: record.route?.pickupAddress ?? '',
    dropAddress: record.route?.dropAddress ?? '',
    routeShortLabel: record.route?.routeShortLabel ?? null,
    payoutHoldStatus: (record.commercial?.payoutHoldStatus ?? 'NONE') as WalletHoldStatus,
    walletCreditAmount: toDecimal(record.commercial?.walletCreditAmount),
    payoutSnapshot: mapSnapshot(record.payoutSnapshot),
  };
}

export class PrismaDriverWalletRepository implements IDriverWalletRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findDriverProfile(driverId: string): Promise<WalletDriverProfile | null> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverType: true,
        monthlySalary: true,
        salaryPayoutPercent: true,
      },
    });
    if (!driver) return null;
    return {
      id: driver.id,
      driverType: driver.driverType as WalletDriverType,
      monthlySalary: driver.monthlySalary !== null ? toDecimal(driver.monthlySalary) : null,
      salaryPayoutPercent: toDecimal(driver.salaryPayoutPercent),
    };
  }

  async findLedgerEntriesInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletLedgerRecord[]> {
    const rows = await this.prisma.financialTransaction.findMany({
      where: {
        partyType: 'DRIVER',
        partyId: driverId,
        createdAt: { gte: range.from, lt: range.to },
      },
      select: {
        id: true,
        type: true,
        category: true,
        amount: true,
        referenceType: true,
        referenceId: true,
        description: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      ...row,
      amount: toDecimal(row.amount),
    }));
  }

  async getNetBalanceBefore(driverId: string, before: Date): Promise<Prisma.Decimal> {
    const grouped = await this.prisma.financialTransaction.groupBy({
      by: ['type'],
      where: {
        partyType: 'DRIVER',
        partyId: driverId,
        createdAt: { lt: before },
      },
      _sum: { amount: true },
    });
    return sumGroupedNet(grouped);
  }

  async sumTripEarnings(driverId: string, range?: { from: Date; to: Date }): Promise<Prisma.Decimal> {
    const grouped = await this.prisma.financialTransaction.groupBy({
      by: ['type'],
      where: {
        partyType: 'DRIVER',
        partyId: driverId,
        category: 'TRIP_EARNING',
        ...(range ? { createdAt: { gte: range.from, lt: range.to } } : {}),
      },
      _sum: { amount: true },
    });
    return sumGroupedNet(grouped);
  }

  async findLastCreditedAt(driverId: string): Promise<Date | null> {
    const last = await this.prisma.financialTransaction.findFirst({
      where: {
        partyType: 'DRIVER',
        partyId: driverId,
        type: 'CREDIT',
        category: 'TRIP_EARNING',
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { createdAt: true },
    });
    return last?.createdAt ?? null;
  }

  async findTripsByIds(driverId: string, tripIds: string[]): Promise<WalletTripMetaRecord[]> {
    if (tripIds.length === 0) return [];
    const records = await this.prisma.trip.findMany({
      where: { driverId, id: { in: tripIds } },
      select: tripMetaSelect,
    });
    return records.map(mapTripMeta);
  }

  async findHeldTripsInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletHeldTripRecord[]> {
    const records = await this.prisma.trip.findMany({
      where: {
        driverId,
        status: 'CLOSED',
        execution: { completedAt: { gte: range.from, lt: range.to } },
        OR: [
          { commercial: { is: { payoutHoldStatus: { in: ['PENDING_REVIEW', 'REJECTED'] } } } },
          { payoutSnapshot: { is: { isHeldForReview: true, releasedAt: null } } },
        ],
      },
      select: {
        ...tripMetaSelect,
        execution: { select: { completedAt: true } },
      },
      orderBy: [{ execution: { completedAt: 'asc' } }, { code: 'asc' }],
    });
    return records
      .filter((r) => r.execution?.completedAt !== null && r.execution?.completedAt !== undefined)
      .map((r) => ({
        ...mapTripMeta(r),
        completedAt: r.execution!.completedAt!,
      }));
  }

  async findSalaryAccruals(driverId: string, months: string[]): Promise<WalletSalaryAccrualRecord[]> {
    if (months.length === 0) return [];
    const [accruals, heldMonths] = await Promise.all([
      this.prisma.driverSalaryAccrual.findMany({
        where: { driverId, month: { in: months } },
        select: { id: true, month: true, amount: true, status: true },
        orderBy: { month: 'asc' },
      }),
      this.prisma.driverMonthlyPayout.findMany({
        where: { driverId, month: { in: months }, onHold: true },
        select: { month: true },
      }),
    ]);

    const heldSet = new Set(heldMonths.map((m) => m.month));
    return accruals.map((a) => ({
      id: a.id,
      month: a.month,
      amount: toDecimal(a.amount),
      status: a.status !== 'PAID' && heldSet.has(a.month) ? 'ON_HOLD' : a.status,
    }));
  }

  // create or sync unpaid monthly salary accrual
  async ensureSalaryAccrual(driverId: string, month: string, amount: Prisma.Decimal): Promise<void> {
    await this.prisma.driverSalaryAccrual.createMany({
      data: [{ driverId, month, amount }],
      skipDuplicates: true,
    });
    await this.prisma.driverSalaryAccrual.updateMany({
      where: { driverId, month, status: { not: 'PAID' } },
      data: { amount },
    });
  }
}
