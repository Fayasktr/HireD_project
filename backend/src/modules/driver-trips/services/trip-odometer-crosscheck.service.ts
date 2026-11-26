import { BadRequestError } from '@shared/errors/app.error.js';
import {
  clampDiscrepancyPercent,
  DEFAULT_ROUTE_TOLERANCE_PERCENT,
  evaluateRouteDistanceTolerance,
} from '@shared/routing/route-tolerance.util.js';
import { TripPayoutHoldStatus } from '../types/driver-trips.types.js';

const DISCREPANCY_THRESHOLD_PERCENT = DEFAULT_ROUTE_TOLERANCE_PERCENT;

export interface OdometerCrosscheckInput {
  startOdometerReading: number | null;
  endOdometerReading: number;
  gpsDistanceKm?: number | null;
  routeDistancesKm?: number[] | null;
  gpsSignalPoor?: boolean;
  driverExplanation?: string | null;
  allowDeferredExplanation?: boolean;
}

export interface OdometerCrosscheckResult {
  odometerDistanceKm: number;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  gpsSignalPoor: boolean;
  flagged: boolean;
  payoutHoldStatus: TripPayoutHoldStatus;
  payoutStatus: 'CREDITED' | 'DECIDED_BY_ADMIN';
  driverExplanation: string | null;
}

export interface OdometerCrosscheckPreviewResult {
  startOdometerReading: number;
  endOdometerReading: number;
  odometerDistanceKm: number;
  gpsDistanceKm: number | null;
  gpsSignalPoor: boolean;
  routeDistancesKm: number[];
  matchedRouteDistanceKm: number | null;
  tolerancePercent: number;
  discrepancyPercent: number | null;
  withinTolerance: boolean;
  flagged: boolean;
  explanationRequired: boolean;
  expectedPayoutHoldStatus: 'NONE' | 'PENDING_REVIEW';
}

export class TripOdometerCrosscheckService {
  // preview odometer vs route/GPS discrepancy without requiring driverExplanation
  preview(input: Omit<OdometerCrosscheckInput, 'driverExplanation'>): OdometerCrosscheckPreviewResult {
    if (input.startOdometerReading === null || input.startOdometerReading === undefined) {
      throw new BadRequestError('Start odometer reading is missing for this trip');
    }
    if (input.endOdometerReading < input.startOdometerReading) {
      throw new BadRequestError('End odometer reading cannot be less than start odometer reading');
    }

    const odometerDistanceKm = Number((input.endOdometerReading - input.startOdometerReading).toFixed(2));
    const gpsDistanceKm = input.gpsDistanceKm ?? null;
    const validRouteDistances = (input.routeDistancesKm ?? []).filter(
      (distance) => Number.isFinite(distance) && distance >= 0,
    );
    const hasRouteDistances = validRouteDistances.length > 0;

    let discrepancyPercent: number | null = null;
    let matchedRouteDistanceKm: number | null = null;
    let gpsSignalPoor: boolean;

    if (hasRouteDistances) {
      // Prefer pickup→destination route alternatives; client GPS is secondary.
      const routeCheck = evaluateRouteDistanceTolerance(
        odometerDistanceKm,
        validRouteDistances,
        DISCREPANCY_THRESHOLD_PERCENT,
      );
      discrepancyPercent = routeCheck.discrepancyPercent;
      matchedRouteDistanceKm = routeCheck.matchedRouteDistanceKm;
      gpsSignalPoor = Boolean(input.gpsSignalPoor);
    } else {
      // GPS-only fallback when no route distances are available.
      // 0/0 is clean only here — never when a meaningful route contradicts it.
      gpsSignalPoor =
        Boolean(input.gpsSignalPoor) ||
        gpsDistanceKm === null ||
        (gpsDistanceKm === 0 && odometerDistanceKm > 0);

      if (gpsDistanceKm !== null && gpsDistanceKm > 0) {
        discrepancyPercent = clampDiscrepancyPercent(
          (Math.abs(odometerDistanceKm - gpsDistanceKm) / gpsDistanceKm) * 100,
        );
      } else if (gpsDistanceKm === 0 && odometerDistanceKm === 0) {
        discrepancyPercent = 0;
      }
    }

    const exceedsThreshold = discrepancyPercent !== null && discrepancyPercent > DISCREPANCY_THRESHOLD_PERCENT;
    const flagged = gpsSignalPoor || exceedsThreshold;

    return {
      startOdometerReading: input.startOdometerReading,
      endOdometerReading: input.endOdometerReading,
      odometerDistanceKm,
      gpsDistanceKm,
      gpsSignalPoor,
      routeDistancesKm: validRouteDistances,
      matchedRouteDistanceKm,
      tolerancePercent: DISCREPANCY_THRESHOLD_PERCENT,
      discrepancyPercent,
      withinTolerance: !flagged,
      flagged,
      explanationRequired: flagged,
      expectedPayoutHoldStatus: flagged ? 'PENDING_REVIEW' : 'NONE',
    };
  }

  // compare odometer delta against possible route distances or tracked GPS distance
  evaluate(input: OdometerCrosscheckInput): OdometerCrosscheckResult {
    const check = this.preview(input);

    const trimmedExplanation = input.driverExplanation?.trim() || null;
    if (!input.allowDeferredExplanation && check.flagged && (!trimmedExplanation || trimmedExplanation.length < 10)) {
      throw new BadRequestError(
        'Driver explanation is required when odometer and GPS distance differ by more than 10% or GPS signal is poor',
        {
          explanationRequired: true,
          odometerDistanceKm: check.odometerDistanceKm,
          gpsDistanceKm: check.gpsDistanceKm,
          gpsSignalPoor: check.gpsSignalPoor,
          routeDistancesKm: check.routeDistancesKm,
          matchedRouteDistanceKm: check.matchedRouteDistanceKm,
          discrepancyPercent: check.discrepancyPercent,
          tolerancePercent: check.tolerancePercent,
        },
      );
    }

    return {
      odometerDistanceKm: check.odometerDistanceKm,
      gpsDistanceKm: check.gpsDistanceKm,
      discrepancyPercent: check.discrepancyPercent,
      gpsSignalPoor: check.gpsSignalPoor,
      flagged: check.flagged,
      payoutHoldStatus: check.expectedPayoutHoldStatus,
      payoutStatus: check.flagged ? 'DECIDED_BY_ADMIN' : 'CREDITED',
      driverExplanation: trimmedExplanation,
    };
  }
}

export const tripOdometerCrosscheckService = new TripOdometerCrosscheckService();
