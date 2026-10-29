import { PrismaClient, Prisma } from '@prisma/client';
import { WalletCreditRecord } from '../types/driver-wallet.types.js';

export interface IDriverWalletRepository {
  /** @deprecated Prefer range/sum methods; kept for callers that need the full ledger. */
  findCredits(driverId: string): Promise<WalletCreditRecord[]>;
  findCreditsInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletCreditRecord[]>;
  sumCredits(driverId: string): Promise<number>;
  sumCreditsBefore(driverId: string, before: Date): Promise<number>;
  findLastCreditedAt(driverId: string): Promise<Date | null>;
}

const creditSelect = {
  code: true,
  route: {
    select: {
      pickupAddress: true,
      dropAddress: true,
      routeShortLabel: true,
    },
  },
  execution: {
    select: {
      completedAt: true,
    },
  },
  commercial: {
    select: {
      walletCreditAmount: true,
    },
  },
} as const;

function creditWhere(driverId: string): Prisma.TripWhereInput {
  return {
    driverId,
    status: 'CLOSED',
    execution: { completedAt: { not: null } },
    commercial: { walletCreditAmount: { gt: 0 } },
  };
}

function toNumber(value: unknown): number {
  return Number(value);
}

function mapCredit(record: any): WalletCreditRecord {
  return {
    code: record.code,
    pickupAddress: record.route?.pickupAddress ?? '',
    dropAddress: record.route?.dropAddress ?? '',
    routeShortLabel: record.route?.routeShortLabel ?? null,
    completedAt: record.execution?.completedAt,
    walletCreditAmount: record.commercial?.walletCreditAmount ?? 0,
  };
}

export class PrismaDriverWalletRepository implements IDriverWalletRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findCredits(driverId: string): Promise<WalletCreditRecord[]> {
    const db = this.prisma as any;
    const records = await db.trip.findMany({
      where: creditWhere(driverId),
      select: creditSelect,
      orderBy: [{ execution: { completedAt: 'asc' } }, { code: 'asc' }],
    });
    return records.map(mapCredit);
  }

  async findCreditsInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletCreditRecord[]> {
    const db = this.prisma as any;
    const records = await db.trip.findMany({
      where: {
        ...creditWhere(driverId),
        execution: { completedAt: { gte: range.from, lt: range.to } },
      },
      select: creditSelect,
      orderBy: [{ execution: { completedAt: 'asc' } }, { code: 'asc' }],
    });
    return records.map(mapCredit);
  }

  async sumCredits(driverId: string): Promise<number> {
    const db = this.prisma as any;
    const result = await db.tripCommercial.aggregate({
      where: {
        walletCreditAmount: { gt: 0 },
        trip: {
          driverId,
          status: 'CLOSED',
          execution: { completedAt: { not: null } },
        },
      },
      _sum: { walletCreditAmount: true },
    });
    return toNumber(result._sum.walletCreditAmount ?? 0);
  }

  async sumCreditsBefore(driverId: string, before: Date): Promise<number> {
    const db = this.prisma as any;
    const result = await db.tripCommercial.aggregate({
      where: {
        walletCreditAmount: { gt: 0 },
        trip: {
          driverId,
          status: 'CLOSED',
          execution: { completedAt: { lt: before } },
        },
      },
      _sum: { walletCreditAmount: true },
    });
    return toNumber(result._sum.walletCreditAmount ?? 0);
  }

  async findLastCreditedAt(driverId: string): Promise<Date | null> {
    const db = this.prisma as any;
    const last = await db.trip.findFirst({
      where: creditWhere(driverId),
      orderBy: [{ execution: { completedAt: 'desc' } }, { code: 'desc' }],
      select: { execution: { select: { completedAt: true } } },
    });
    return last?.execution?.completedAt ?? null;
  }
}
