import { IDriverWalletRepository } from '../repositories/driver-wallet.repository.js';
import { WalletEarningsResult, WalletTransactionsResult } from '../types/driver-wallet.types.js';

export interface IDriverWalletService {
  getEarnings(driverId: string): Promise<WalletEarningsResult>;
  getTransactions(driverId: string): Promise<WalletTransactionsResult>;
  getTransactionsForRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult>;
}

export class DriverWalletService implements IDriverWalletService {
  constructor(
    private readonly repository: IDriverWalletRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getEarnings(driverId: string): Promise<WalletEarningsResult> {
    const result = await this.walletForCurrentMonth(driverId);
    return {
      totalEarned: result.totalEarned,
      monthEarnings: result.monthEarnings,
      lastCreditedAt: result.lastCreditedAt,
    };
  }

  async getTransactions(driverId: string): Promise<WalletTransactionsResult> {
    return this.walletForCurrentMonth(driverId);
  }

  async getTransactionsForRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult> {
    return this.walletForRange(driverId, range);
  }

  private async walletForCurrentMonth(driverId: string): Promise<WalletTransactionsResult> {
    return this.walletForRange(driverId, this.currentIstMonthRange());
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

  private currentIstMonthRange(): { from: Date; to: Date } {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'numeric',
    }).formatToParts(this.now());
    const part = (type: 'year' | 'month'): number => Number(parts.find((value) => value.type === type)?.value);
    const year = part('year');
    const month = part('month');

    return {
      from: new Date(Date.UTC(year, month - 1, 1, -5, -30)),
      to: new Date(Date.UTC(year, month, 1, -5, -30)),
    };
  }
}
