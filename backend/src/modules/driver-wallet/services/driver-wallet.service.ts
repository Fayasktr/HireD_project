import { NotFoundError } from '@/shared/errors/app.error.js';
import { IDriverWalletRepository } from '../repositories/driver-wallet.repository.js';
import {
  WalletDriverProfile,
  WalletEarningsResult,
  WalletTransactionsResult,
} from '../types/driver-wallet.types.js';
import { buildEarningsSummary, buildLedgerTransactions } from './driver-wallet.mapper.js';
import { currentIstMonthRange, istMonthOf, istMonthsStartingInRange } from './driver-wallet.period.js';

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
    const profile = await this.requireProfile(driverId);
    const current = currentIstMonthRange(this.now());

    if (profile.driverType === 'SALARIED' && profile.monthlySalary?.greaterThan(0)) {
      await this.repository.ensureSalaryAccrual(driverId, current.month, profile.monthlySalary);
    }

    const [lifetimeTripEarnings, periodTripEarnings, lastCreditedAt, salaryAccruals] = await Promise.all([
      this.repository.sumTripEarnings(driverId),
      this.repository.sumTripEarnings(driverId, { from: current.from, to: current.to }),
      this.repository.findLastCreditedAt(driverId),
      profile.driverType === 'SALARIED'
        ? this.repository.findSalaryAccruals(driverId, [current.month])
        : Promise.resolve([]),
    ]);

    return buildEarningsSummary({
      profile,
      payrollMonth: current.month,
      lifetimeTripEarnings,
      periodTripEarnings,
      lastCreditedAt,
      salaryAccruals,
    });
  }

  async getTransactions(driverId: string): Promise<WalletTransactionsResult> {
    const current = currentIstMonthRange(this.now());
    return this.walletForRange(driverId, { from: current.from, to: current.to }, current.month);
  }

  async getTransactionsForRange(driverId: string, range: { from: Date; to: Date }): Promise<WalletTransactionsResult> {
    return this.walletForRange(driverId, range, istMonthOf(this.now()));
  }

  private async requireProfile(driverId: string): Promise<WalletDriverProfile> {
    const profile = await this.repository.findDriverProfile(driverId);
    if (!profile) throw new NotFoundError('Driver', driverId);
    return profile;
  }

  private async walletForRange(
    driverId: string,
    range: { from: Date; to: Date },
    currentMonth: string,
  ): Promise<WalletTransactionsResult> {
    const profile = await this.requireProfile(driverId);
    const monthsInRange = istMonthsStartingInRange(range);

    if (
      profile.driverType === 'SALARIED' &&
      profile.monthlySalary?.greaterThan(0) &&
      monthsInRange.includes(currentMonth)
    ) {
      await this.repository.ensureSalaryAccrual(driverId, currentMonth, profile.monthlySalary);
    }

    const [
      ledgerRows,
      openingBalance,
      lifetimeTripEarnings,
      periodTripEarnings,
      lastCreditedAt,
      heldTrips,
      salaryAccruals,
    ] = await Promise.all([
      this.repository.findLedgerEntriesInRange(driverId, range),
      this.repository.getNetBalanceBefore(driverId, range.from),
      this.repository.sumTripEarnings(driverId),
      this.repository.sumTripEarnings(driverId, range),
      this.repository.findLastCreditedAt(driverId),
      this.repository.findHeldTripsInRange(driverId, range),
      profile.driverType === 'SALARIED'
        ? this.repository.findSalaryAccruals(driverId, monthsInRange)
        : Promise.resolve([]),
    ]);

    const tripIds = Array.from(
      new Set(
        ledgerRows
          .filter((row) => row.referenceType === 'TRIP' && row.category === 'TRIP_EARNING' && row.type === 'CREDIT')
          .map((row) => row.referenceId),
      ),
    );
    const tripMetaList = await this.repository.findTripsByIds(driverId, tripIds);
    const tripMetaById = new Map(tripMetaList.map((trip) => [trip.id, trip]));

    const transactions = buildLedgerTransactions({
      driverType: profile.driverType,
      openingBalance,
      ledgerRows,
      tripMetaById,
      heldTrips,
      salaryAccruals,
    });

    const summary = buildEarningsSummary({
      profile,
      payrollMonth: currentMonth,
      lifetimeTripEarnings,
      periodTripEarnings,
      lastCreditedAt,
      salaryAccruals,
    });

    return {
      ...summary,
      transactions,
    };
  }
}
