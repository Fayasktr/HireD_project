export interface WalletCreditRecord {
  code: string;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  completedAt: Date;
  walletCreditAmount: number | string | { toString(): string };
}

export interface WalletTransaction {
  tripCode: string;
  route: string;
  creditedAt: string;
  amount: number;
  balanceAfter: number;
}

export interface WalletTransactionsResult {
  totalEarned: number;
  monthEarnings: number;
  lastCreditedAt: string | null;
  transactions: WalletTransaction[];
}
