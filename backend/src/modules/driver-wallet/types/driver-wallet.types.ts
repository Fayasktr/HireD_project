import { Prisma, TransactionCategory, TransactionType } from '@prisma/client';

export type WalletDriverType = 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
export type WalletEntryType = 'TRIP_EARNING' | 'SALARY_ACCRUAL' | 'PAYOUT' | 'ADJUSTMENT' | 'DEDUCTION';
export type WalletDirection = 'CREDIT' | 'DEBIT';
export type WalletHoldStatus = 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type WalletSalaryStatus = 'ACCRUED' | 'PAID' | 'ON_HOLD' | 'NOT_APPLICABLE';

export interface WalletPayoutDetail {
  chartAmount: number | null;
  applicablePercent: number | null;
  creditedAmount: number;
  outsourcedShare: number | null;
  isAfterEightPm: boolean;
  holdStatus: WalletHoldStatus;
  tripPayoutSnapshotId: string | null;
}

export interface WalletSalarySummary {
  monthlySalary: number;
  salaryPayoutPercent: number;
  isInformationalOnly: true;
  payrollMonth: string;
  status: WalletSalaryStatus;
}

export interface WalletTransaction {
  id: string;
  entryType: WalletEntryType;
  direction: WalletDirection;
  tripCode: string | null;
  route: string | null;
  title: string | null;
  creditedAt: string;
  amount: number;
  balanceAfter: number;
  affectsWalletBalance: boolean;
  driverType: WalletDriverType;
  payout: WalletPayoutDetail | null;
}

export interface WalletEarningsResult {
  driverId: string;
  driverType: WalletDriverType;
  driverSubtype: 'FULL_TIME' | 'PART_TIME' | null;
  totalEarned: number;
  monthEarnings: number;
  lastCreditedAt: string | null;
  monthTripEarnings: number;
  monthSalaryAmount: number;
  monthSalaryPercentEarnings: number;
  monthTotalCompensation: number;
  lifetimeTripEarnings: number;
  salary: WalletSalarySummary | null;
}

export interface WalletTransactionsResult extends WalletEarningsResult {
  transactions: WalletTransaction[];
}

export interface WalletDriverProfile {
  id: string;
  driverType: WalletDriverType;
  monthlySalary: Prisma.Decimal | null;
  salaryPayoutPercent: Prisma.Decimal;
}

export interface WalletLedgerRecord {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: Prisma.Decimal;
  referenceType: string;
  referenceId: string;
  description: string;
  createdAt: Date;
}

export interface WalletTripSnapshotMeta {
  id: string;
  baseRate: Prisma.Decimal;
  applicablePercent: Prisma.Decimal;
  calculatedAmount: Prisma.Decimal;
  outsourcedAmount: Prisma.Decimal | null;
  isAfterEightPm: boolean;
  isHeldForReview: boolean;
  releasedAt: Date | null;
}

export interface WalletTripMetaRecord {
  id: string;
  code: string;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  payoutHoldStatus: WalletHoldStatus;
  walletCreditAmount: Prisma.Decimal;
  payoutSnapshot: WalletTripSnapshotMeta | null;
}

export interface WalletHeldTripRecord extends WalletTripMetaRecord {
  completedAt: Date;
}

export interface WalletSalaryAccrualRecord {
  id: string;
  month: string;
  amount: Prisma.Decimal;
  status: 'ACCRUED' | 'PAID' | 'ON_HOLD';
}
