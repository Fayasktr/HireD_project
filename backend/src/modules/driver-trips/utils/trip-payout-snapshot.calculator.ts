import { Prisma } from '@prisma/client';
import {
  DriverPayoutRateConfig,
  DriverType,
  PayoutSnapshot,
} from '../types/driver-trips.types.js';

type DecimalLike = number | string | Prisma.Decimal | { toString(): string };

export interface PayoutCalculationInput {
  driverType: DriverType;
  rateConfig?: DriverPayoutRateConfig | null;
  tripAmount?: DecimalLike | null;
  driverSplitPercent?: DecimalLike | null;
  companySplitPercent?: DecimalLike | null;
  existingWalletCreditAmount?: DecimalLike | null;
  odometerDistanceKm: number;
  calculatedAt: Date;
}

export interface PayoutCalculationResult {
  appliedDriverType: DriverType;
  walletCreditAmount: Prisma.Decimal;
  companyShareAmount: Prisma.Decimal | null;
  driverSplitPercent: Prisma.Decimal | null;
  companySplitPercent: Prisma.Decimal | null;
  tripAmount: Prisma.Decimal | null;
  payoutSnapshot: PayoutSnapshot;
}

function toDecimal(value: DecimalLike | null | undefined): Prisma.Decimal | null {
  if (value === null || value === undefined) return null;
  return new Prisma.Decimal(value.toString());
}

export class TripPayoutSnapshotService {
  // calculate driver credit and freeze rate snapshot
  calculateAndSnapshot(input: PayoutCalculationInput): PayoutCalculationResult {
    const config = input.rateConfig ?? {};
    const tripAmount = toDecimal(input.tripAmount);
    const defaultDriverSplit = toDecimal(input.driverSplitPercent);
    const defaultCompanySplit = toDecimal(input.companySplitPercent);
    const odometerDec = new Prisma.Decimal(input.odometerDistanceKm).toDecimalPlaces(2);

    let walletCredit = new Prisma.Decimal(0);
    let appliedDriverSplit = defaultDriverSplit;
    let appliedCompanySplit = defaultCompanySplit;
    let perTripAllowance: Prisma.Decimal | null = null;
    let baseRate: Prisma.Decimal | null = null;
    let perKmRate: Prisma.Decimal | null = null;

    if (input.driverType === 'SALARIED') {
      perTripAllowance = new Prisma.Decimal(config.perTripAllowance ?? 0).toDecimalPlaces(2);
      walletCredit = perTripAllowance;
    } else if (input.driverType === 'OUTSOURCED') {
      if (config.baseRate !== undefined && config.baseRate !== null || config.perKmRate !== undefined && config.perKmRate !== null) {
        baseRate = new Prisma.Decimal(config.baseRate ?? 0).toDecimalPlaces(2);
        perKmRate = new Prisma.Decimal(config.perKmRate ?? 0).toDecimalPlaces(2);
        walletCredit = baseRate.plus(perKmRate.mul(odometerDec)).toDecimalPlaces(2);
      } else if (input.existingWalletCreditAmount !== undefined && input.existingWalletCreditAmount !== null) {
        walletCredit = new Prisma.Decimal(input.existingWalletCreditAmount.toString()).toDecimalPlaces(2);
      } else if (tripAmount && defaultDriverSplit) {
        walletCredit = tripAmount.mul(defaultDriverSplit).div(100).toDecimalPlaces(2);
      }
    } else {
      const overrideSplit = config.commissionPercent !== undefined && config.commissionPercent !== null
        ? new Prisma.Decimal(config.commissionPercent).toDecimalPlaces(2)
        : null;
      appliedDriverSplit = overrideSplit ?? defaultDriverSplit;
      if (overrideSplit) {
        appliedCompanySplit = new Prisma.Decimal(100).minus(overrideSplit).toDecimalPlaces(2);
      }

      if (input.existingWalletCreditAmount !== undefined && input.existingWalletCreditAmount !== null && !overrideSplit) {
        walletCredit = new Prisma.Decimal(input.existingWalletCreditAmount.toString()).toDecimalPlaces(2);
      } else if (tripAmount && appliedDriverSplit) {
        walletCredit = tripAmount.mul(appliedDriverSplit).div(100).toDecimalPlaces(2);
      }
    }

    const companyShareAmount = tripAmount
      ? tripAmount.minus(walletCredit).toDecimalPlaces(2)
      : null;

    const payoutSnapshot: PayoutSnapshot = {
      driverType: input.driverType,
      tripAmount: tripAmount ? tripAmount.toFixed(2) : null,
      driverSplitPercent: appliedDriverSplit ? appliedDriverSplit.toFixed(2) : null,
      perTripAllowance: perTripAllowance ? perTripAllowance.toFixed(2) : null,
      baseRate: baseRate ? baseRate.toFixed(2) : null,
      perKmRate: perKmRate ? perKmRate.toFixed(2) : null,
      odometerDistanceKm: odometerDec.toFixed(2),
      appliedCredit: walletCredit.toFixed(2),
      calculatedAt: input.calculatedAt.toISOString(),
    };

    return {
      appliedDriverType: input.driverType,
      walletCreditAmount: walletCredit,
      companyShareAmount,
      driverSplitPercent: appliedDriverSplit,
      companySplitPercent: appliedCompanySplit,
      tripAmount,
      payoutSnapshot,
    };
  }
}

export const tripPayoutSnapshotService = new TripPayoutSnapshotService();
