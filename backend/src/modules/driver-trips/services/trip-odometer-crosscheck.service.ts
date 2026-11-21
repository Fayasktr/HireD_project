import { BadRequestError } from '@shared/errors/app.error.js';
import {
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

export class TripOdometerCrosscheckService {
  // compare odometer delta against possible route distances or tracked GPS distance
  evaluate(input: OdometerCrosscheckInput): OdometerCrosscheckResult {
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
    let gpsSignalPoor: boolean;

    if (hasRouteDistances) {
      const routeCheck = evaluateRouteDistanceTolerance(
        odometerDistanceKm,
        validRouteDistances,
        DISCREPANCY_THRESHOLD_PERCENT,
      );
      discrepancyPercent = routeCheck.discrepancyPercent;
      gpsSignalPoor = Boolean(input.gpsSignalPoor);
    } else {
      gpsSignalPoor =
        Boolean(input.gpsSignalPoor) ||
        gpsDistanceKm === null ||
        (gpsDistanceKm === 0 && odometerDistanceKm > 0);

      if (gpsDistanceKm !== null && gpsDistanceKm > 0) {
        discrepancyPercent = Number(((Math.abs(odometerDistanceKm - gpsDistanceKm) / gpsDistanceKm) * 100).toFixed(2));
      } else if (gpsDistanceKm === 0 && odometerDistanceKm === 0) {
        discrepancyPercent = 0;
      }
    }

    const exceedsThreshold = discrepancyPercent !== null && discrepancyPercent > DISCREPANCY_THRESHOLD_PERCENT;
    const flagged = gpsSignalPoor || exceedsThreshold;

    const trimmedExplanation = input.driverExplanation?.trim() || null;
    if (flagged && (!trimmedExplanation || trimmedExplanation.length < 10)) {
      throw new BadRequestError(
        'Driver explanation is required when odometer and GPS distance differ by more than 10% or GPS signal is poor',
      );
    }

    return {
      odometerDistanceKm,
      gpsDistanceKm,
      discrepancyPercent,
      gpsSignalPoor,
      flagged,
      payoutHoldStatus: flagged ? 'PENDING_REVIEW' : 'NONE',
      payoutStatus: flagged ? 'DECIDED_BY_ADMIN' : 'CREDITED',
      driverExplanation: trimmedExplanation,
    };
  }
}

export const tripOdometerCrosscheckService = new TripOdometerCrosscheckService();
