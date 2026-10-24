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
  pickupAddress: true,
  dropAddress: true,
  routeShortLabel: true,
  completedAt: true,
  walletCreditAmount: true,
} as const;

function creditWhere(driverId: string): Prisma.TripWhereInput {
  return {
    driverId,
    status: 'CLOSED',
    completedAt: { not: null },
    walletCreditAmount: { gt: 0 },
  };
}

function toNumber(value: unknown): number {
  return Number(value);
}

export class PrismaDriverWalletRepository implements IDriverWalletRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findCredits(driverId: string): Promise<WalletCreditRecord[]> {
    const db = this.prisma as any;
    return db.trip.findMany({
      where: creditWhere(driverId),
      select: creditSelect,
      orderBy: [{ completedAt: 'asc' }, { code: 'asc' }],
    });
  }

  async findCreditsInRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletCreditRecord[]> {
    const db = this.prisma as any;
    return db.trip.findMany({
      where: {
        ...creditWhere(driverId),
        completedAt: { gte: range.from, lt: range.to },
      },
      select: creditSelect,
      orderBy: [{ completedAt: 'asc' }, { code: 'asc' }],
    });
  }

  async sumCredits(driverId: string): Promise<number> {
    const result = await this.prisma.trip.aggregate({
      where: creditWhere(driverId),
      _sum: { walletCreditAmount: true },
    });
    return toNumber(result._sum.walletCreditAmount ?? 0);
  }

  async sumCreditsBefore(driverId: string, before: Date): Promise<number> {
    const result = await this.prisma.trip.aggregate({
      where: {
        ...creditWhere(driverId),
        completedAt: { lt: before },
      },
      _sum: { walletCreditAmount: true },
    });
    return toNumber(result._sum.walletCreditAmount ?? 0);
  }

  async findLastCreditedAt(driverId: string): Promise<Date | null> {
    const last = await this.prisma.trip.findFirst({
      where: creditWhere(driverId),
      orderBy: [{ completedAt: 'desc' }, { code: 'desc' }],
      select: { completedAt: true },
    });
    return last?.completedAt ?? null;
  }
}
