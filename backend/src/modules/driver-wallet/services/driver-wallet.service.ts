import { IDriverWalletRepository } from '../repositories/driver-wallet.repository.js';
import { WalletEarningsResult, WalletTransactionsResult } from '../types/driver-wallet.types.js';

export interface IDriverWalletService {
  getEarnings(driverId: string, range: { from: Date; to: Date }): Promise<WalletEarningsResult>;
  getTransactions(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult>;
}

export class DriverWalletService implements IDriverWalletService {
  constructor(private readonly repository: IDriverWalletRepository) {}

  async getEarnings(driverId: string, range: { from: Date; to: Date }): Promise<WalletEarningsResult> {
    const result = await this.walletForRange(driverId, range);
    return {
      totalEarned: result.totalEarned,
      monthEarnings: result.monthEarnings,
      lastCreditedAt: result.lastCreditedAt,
    };
  }

  async getTransactions(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult> {
    return this.walletForRange(driverId, range);
  }

  private async walletForRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult> {
    const credits = await this.repository.findCredits(driverId);
    let balance = 0;
    let monthEarnings = 0;
    const lastCredit = credits.at(-1);
    const lastCreditedAt = lastCredit?.completedAt.toISOString() ?? null;
    const transactions = [];

    for (const credit of credits) {
      const amount = Number(credit.walletCreditAmount);
      balance += amount;
      if (credit.completedAt >= range.from && credit.completedAt < range.to) {
        monthEarnings += amount;
        transactions.push({
          tripCode: credit.code,
          route: credit.routeShortLabel ?? `${credit.pickupAddress} → ${credit.dropAddress}`,
          creditedAt: credit.completedAt.toISOString(),
          amount,
          balanceAfter: balance,
        });
      }
    }

    return {
      totalEarned: balance,
      monthEarnings,
      lastCreditedAt,
      transactions: transactions.reverse(),
    };
  }
}
