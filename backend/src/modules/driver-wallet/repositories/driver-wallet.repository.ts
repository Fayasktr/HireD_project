import { PrismaClient } from '@prisma/client';
import { WalletCreditRecord } from '../types/driver-wallet.types.js';

export interface IDriverWalletRepository {
  findCredits(driverId: string): Promise<WalletCreditRecord[]>;
}

export class PrismaDriverWalletRepository implements IDriverWalletRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findCredits(driverId: string): Promise<WalletCreditRecord[]> {
    const db = this.prisma as any;
    return db.trip.findMany({
      where: {
        driverId,
        status: 'CLOSED',
        completedAt: { not: null },
        walletCreditAmount: { gt: 0 },
      },
      select: {
        code: true,
        pickupAddress: true,
        dropAddress: true,
        routeShortLabel: true,
        completedAt: true,
        walletCreditAmount: true,
      },
      orderBy: [{ completedAt: 'asc' }, { code: 'asc' }],
    });
  }
}
