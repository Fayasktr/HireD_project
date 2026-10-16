import { IDriverWalletRepository } from '../repositories/driver-wallet.repository.js';
import { WalletTransactionsResult } from '../types/driver-wallet.types.js';

export interface IDriverWalletService {
  getTransactions(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult>;
}

export class DriverWalletService implements IDriverWalletService {
  constructor(private readonly repository: IDriverWalletRepository) {}

  async getTransactions(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult> {
    const credits = await this.repository.findCreditsBefore(driverId, range.to);
    let balance = 0;
    let monthEarnings = 0;
    let lastCreditedAt: string | null = null;
    const transactions = [];

    for (const credit of credits) {
      const amount = Number(credit.walletCreditAmount);
      balance += amount;
      if (credit.completedAt >= range.from) {
        monthEarnings += amount;
        lastCreditedAt = credit.completedAt.toISOString();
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
