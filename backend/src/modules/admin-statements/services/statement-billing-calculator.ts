/**
 * Domain rules for resolving billable trip amounts and commercial split fallbacks.
 * Extracted from admin-statements repository (SRP / DIP).
 */

import { Prisma } from '@prisma/client';
import {
  CompanyBillingInfoEntity,
  EligibleTripEntity,
} from '../types/admin-statements.types.js';

export interface ResolvedTripBilling {
  tripAmount: string;
  driverSplitPercent: string;
  companySplitPercent: string;
}

export class StatementBillingCalculator {
  /**
   * Resolves driver/company split percents: trip override → company default → 80/20.
   */
  public resolveSplitPercents(
    trip: Pick<EligibleTripEntity, 'driverSplitPercent' | 'companySplitPercent'>,
    company?: Pick<CompanyBillingInfoEntity, 'driverSplitPercent' | 'companySplitPercent'> | null
  ): { driverSplitPercent: string; companySplitPercent: string } {
    return {
      driverSplitPercent:
        trip.driverSplitPercent || company?.driverSplitPercent || '80.00',
      companySplitPercent:
        trip.companySplitPercent || company?.companySplitPercent || '20.00',
    };
  }

  /**
   * Resolves billable trip amount from raw persisted fields (same fallback chain as before).
   */
  public resolveTripAmount(
    trip: Pick<
      EligibleTripEntity,
      | 'tripAmount'
      | 'walletCreditAmount'
      | 'companyShareAmount'
      | 'driverSplitPercent'
      | 'odometerDistanceKm'
      | 'clientPriceChartBands'
    >,
    resolvedDriverSplitPercent: string
  ): string {
    if (trip.tripAmount) {
      return Number(trip.tripAmount).toFixed(2);
    }

    // compute from client price chart using reviewed odometer distance
    if (trip.odometerDistanceKm != null && trip.clientPriceChartBands?.length) {
      const distance = Number(trip.odometerDistanceKm);
      if (Number.isFinite(distance) && distance >= 0) {
        const band = trip.clientPriceChartBands.find(
          (b) => distance >= b.minDistanceKm && (b.maxDistanceKm === null || distance < b.maxDistanceKm),
        );
        if (band) {
          const amount = new Prisma.Decimal(band.baseFare).plus(
            new Prisma.Decimal(distance).mul(new Prisma.Decimal(band.ratePerKm)),
          );
          return amount.toFixed(2);
        }
      }
    }

    if (trip.walletCreditAmount && trip.companyShareAmount) {
      return (Number(trip.walletCreditAmount) + Number(trip.companyShareAmount)).toFixed(2);
    }

    if (trip.walletCreditAmount) {
      const splitRatio = Number(resolvedDriverSplitPercent) / 100;
      const computed =
        splitRatio > 0
          ? Number(trip.walletCreditAmount) / splitRatio
          : Number(trip.walletCreditAmount);
      return computed.toFixed(2);
    }

    return '0.00';
  }

  /**
   * Full resolution used by AdminStatementsService when building draft line items.
   */
  public resolve(
    trip: EligibleTripEntity,
    company?: Pick<CompanyBillingInfoEntity, 'driverSplitPercent' | 'companySplitPercent'> | null
  ): ResolvedTripBilling {
    const splits = this.resolveSplitPercents(trip, company);
    const tripAmount = this.resolveTripAmount(
      { ...trip, driverSplitPercent: splits.driverSplitPercent },
      splits.driverSplitPercent
    );
    return {
      tripAmount,
      driverSplitPercent: splits.driverSplitPercent,
      companySplitPercent: splits.companySplitPercent,
    };
  }
}
