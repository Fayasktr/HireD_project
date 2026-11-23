import { Prisma, TransactionCategory, TransactionType } from '@prisma/client';
import {
  WalletDriverProfile,
  WalletDriverType,
  WalletEarningsResult,
  WalletEntryType,
  WalletHeldTripRecord,
  WalletHoldStatus,
  WalletLedgerRecord,
  WalletPayoutDetail,
  WalletSalaryAccrualRecord,
  WalletSalarySummary,
  WalletTransaction,
  WalletTripMetaRecord,
} from '../types/driver-wallet.types.js';
import { formatSalaryTitle, istMonthRange } from './driver-wallet.period.js';

export function toMoneyNumber(value: Prisma.Decimal | number | string): number {
  return Number(new Prisma.Decimal(value).toDecimalPlaces(2).toString());
}

export function mapLedgerEntryType(category: TransactionCategory, type: TransactionType): WalletEntryType {
  if (category === 'TRIP_EARNING' && type === 'CREDIT') return 'TRIP_EARNING';
  if (category === 'DRIVER_PAYOUT') return 'PAYOUT';
  if (category === 'PENALTY_OR_DEDUCTION') return 'DEDUCTION';
  return 'ADJUSTMENT';
}

function formatRoute(meta: WalletTripMetaRecord): string {
  return meta.routeShortLabel ?? `${meta.pickupAddress} → ${meta.dropAddress}`;
}

function resolveHoldStatus(meta: WalletTripMetaRecord): WalletHoldStatus {
  if (meta.payoutHoldStatus !== 'NONE') return meta.payoutHoldStatus;
  if (meta.payoutSnapshot?.isHeldForReview && !meta.payoutSnapshot.releasedAt) return 'PENDING_REVIEW';
  return 'NONE';
}

function buildPayoutDetail(
  driverType: WalletDriverType,
  creditedAmount: Prisma.Decimal,
  meta: WalletTripMetaRecord | undefined,
): WalletPayoutDetail | null {
  if (!meta) return null;
  const snap = meta.payoutSnapshot;
  const holdStatus = resolveHoldStatus(meta);

  if (!snap) {
    return {
      chartAmount: null,
      applicablePercent: null,
      creditedAmount: toMoneyNumber(creditedAmount),
      outsourcedShare: driverType === 'OUTSOURCED' ? toMoneyNumber(creditedAmount) : null,
      isAfterEightPm: false,
      holdStatus,
      tripPayoutSnapshotId: null,
    };
  }

  return {
    chartAmount: driverType === 'OUTSOURCED' ? null : toMoneyNumber(snap.baseRate),
    applicablePercent: driverType === 'OUTSOURCED' ? null : toMoneyNumber(snap.applicablePercent),
    creditedAmount: toMoneyNumber(creditedAmount),
    outsourcedShare: snap.outsourcedAmount ? toMoneyNumber(snap.outsourcedAmount) : null,
    isAfterEightPm: snap.isAfterEightPm,
    holdStatus,
    tripPayoutSnapshotId: snap.id,
  };
}

interface SortableWalletRow {
  sortAt: number;
  sortKey: string;
  delta: Prisma.Decimal;
  build: (balanceAfter: number) => WalletTransaction;
}

export interface BuildTransactionsInput {
  driverType: WalletDriverType;
  openingBalance: Prisma.Decimal;
  ledgerRows: WalletLedgerRecord[];
  tripMetaById: Map<string, WalletTripMetaRecord>;
  heldTrips: WalletHeldTripRecord[];
  salaryAccruals: WalletSalaryAccrualRecord[];
}

// merge ledger, held trips, and salary rows with running balance newest-first
export function buildLedgerTransactions(input: BuildTransactionsInput): WalletTransaction[] {
  const rows: SortableWalletRow[] = [];
  const creditedTripIds = new Set<string>();

  for (const row of input.ledgerRows) {
    const entryType = mapLedgerEntryType(row.category, row.type);
    const isTripCredit = entryType === 'TRIP_EARNING' && row.referenceType === 'TRIP';
    if (isTripCredit) creditedTripIds.add(row.referenceId);
    const tripMeta = isTripCredit ? input.tripMetaById.get(row.referenceId) : undefined;
    const delta = row.type === 'CREDIT' ? row.amount : row.amount.neg();

    rows.push({
      sortAt: row.createdAt.getTime(),
      sortKey: `1:${row.id}`,
      delta,
      build: (balanceAfter) => ({
        id: row.id,
        entryType,
        direction: row.type,
        tripCode: tripMeta ? tripMeta.code : null,
        route: tripMeta ? formatRoute(tripMeta) : null,
        title: isTripCredit ? null : row.description,
        creditedAt: row.createdAt.toISOString(),
        amount: toMoneyNumber(row.amount),
        balanceAfter,
        affectsWalletBalance: true,
        driverType: input.driverType,
        payout: isTripCredit ? buildPayoutDetail(input.driverType, row.amount, tripMeta) : null,
      }),
    });
  }

  for (const trip of input.heldTrips) {
    if (creditedTripIds.has(trip.id)) continue;
    const expectedAmount = trip.payoutSnapshot?.calculatedAmount ?? trip.walletCreditAmount;

    rows.push({
      sortAt: trip.completedAt.getTime(),
      sortKey: `2:${trip.id}`,
      delta: new Prisma.Decimal(0),
      build: (balanceAfter) => ({
        id: trip.payoutSnapshot?.id ?? trip.id,
        entryType: 'TRIP_EARNING',
        direction: 'CREDIT',
        tripCode: trip.code,
        route: formatRoute(trip),
        title: null,
        creditedAt: trip.completedAt.toISOString(),
        amount: toMoneyNumber(expectedAmount),
        balanceAfter,
        affectsWalletBalance: false,
        driverType: input.driverType,
        payout: buildPayoutDetail(input.driverType, new Prisma.Decimal(0), trip),
      }),
    });
  }

  if (input.driverType === 'SALARIED') {
    for (const accrual of input.salaryAccruals) {
      const monthStart = istMonthRange(accrual.month).from;
      rows.push({
        sortAt: monthStart.getTime(),
        sortKey: `0:${accrual.month}:${accrual.id}`,
        delta: new Prisma.Decimal(0),
        build: (balanceAfter) => ({
          id: accrual.id,
          entryType: 'SALARY_ACCRUAL',
          direction: 'CREDIT',
          tripCode: null,
          route: null,
          title: formatSalaryTitle(accrual.month),
          creditedAt: monthStart.toISOString(),
          amount: toMoneyNumber(accrual.amount),
          balanceAfter,
          affectsWalletBalance: false,
          driverType: 'SALARIED',
          payout: null,
        }),
      });
    }
  }

  rows.sort((a, b) => (a.sortAt !== b.sortAt ? a.sortAt - b.sortAt : a.sortKey.localeCompare(b.sortKey)));

  let balance = input.openingBalance;
  const built: WalletTransaction[] = [];
  for (const row of rows) {
    balance = balance.plus(row.delta);
    built.push(row.build(toMoneyNumber(balance)));
  }

  return built.reverse();
}

export interface BuildEarningsInput {
  profile: WalletDriverProfile;
  payrollMonth: string;
  lifetimeTripEarnings: Prisma.Decimal;
  periodTripEarnings: Prisma.Decimal;
  lastCreditedAt: Date | null;
  salaryAccruals: WalletSalaryAccrualRecord[];
}

// build driver-type-aware earnings summary
export function buildEarningsSummary(input: BuildEarningsInput): WalletEarningsResult {
  const { profile } = input;
  const lifetime = toMoneyNumber(input.lifetimeTripEarnings);
  const periodTrips = toMoneyNumber(input.periodTripEarnings);

  if (profile.driverType !== 'SALARIED') {
    return {
      driverId: profile.id,
      driverType: profile.driverType,
      driverSubtype: null,
      totalEarned: lifetime,
      monthEarnings: periodTrips,
      lastCreditedAt: input.lastCreditedAt?.toISOString() ?? null,
      monthTripEarnings: periodTrips,
      monthSalaryAmount: 0,
      monthSalaryPercentEarnings: 0,
      monthTotalCompensation: periodTrips,
      lifetimeTripEarnings: lifetime,
      salary: null,
    };
  }

  const salarySum = input.salaryAccruals.reduce((acc, row) => acc.plus(row.amount), new Prisma.Decimal(0));
  const currentAccrual = input.salaryAccruals.find((row) => row.month === input.payrollMonth);
  const configuredSalary = profile.monthlySalary ?? new Prisma.Decimal(0);
  const hasSalary = configuredSalary.greaterThan(0) || salarySum.greaterThan(0);

  const salaryBlock: WalletSalarySummary = {
    monthlySalary: toMoneyNumber(configuredSalary),
    salaryPayoutPercent: toMoneyNumber(profile.salaryPayoutPercent),
    isInformationalOnly: true,
    payrollMonth: input.payrollMonth,
    status: currentAccrual ? currentAccrual.status : hasSalary ? 'ACCRUED' : 'NOT_APPLICABLE',
  };

  const monthSalaryAmount = toMoneyNumber(salarySum);
  const monthTotalCompensation = toMoneyNumber(salarySum.plus(input.periodTripEarnings));

  return {
    driverId: profile.id,
    driverType: 'SALARIED',
    driverSubtype: null,
    totalEarned: lifetime,
    monthEarnings: periodTrips,
    lastCreditedAt: input.lastCreditedAt?.toISOString() ?? null,
    monthTripEarnings: periodTrips,
    monthSalaryAmount,
    monthSalaryPercentEarnings: periodTrips,
    monthTotalCompensation,
    lifetimeTripEarnings: lifetime,
    salary: salaryBlock,
  };
}
