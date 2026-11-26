export const DEFAULT_ROUTE_TOLERANCE_PERCENT = 10;
export const MAX_DISCREPANCY_PERCENT = 99_999_999.99;

// cap discrepancy percentage to Decimal(10, 2) bounds
export function clampDiscrepancyPercent(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Number(value.toFixed(2)), MAX_DISCREPANCY_PERCENT);
}

export interface RouteToleranceResult {
  routeDistancesKm: number[];
  matchedRouteDistanceKm: number | null;
  discrepancyPercent: number | null;
  withinTolerance: boolean;
  tolerancePercent: number;
}

// check actual distance against closest possible route within tolerance
export function evaluateRouteDistanceTolerance(
  actualDistanceKm: number,
  routeDistancesKm: number[],
  tolerancePercent: number = DEFAULT_ROUTE_TOLERANCE_PERCENT,
): RouteToleranceResult {
  const validRoutes = routeDistancesKm.filter(
    (distance) => Number.isFinite(distance) && distance >= 0,
  );

  if (validRoutes.length === 0 || !Number.isFinite(actualDistanceKm) || actualDistanceKm < 0) {
    return {
      routeDistancesKm: validRoutes,
      matchedRouteDistanceKm: null,
      discrepancyPercent: null,
      withinTolerance: false,
      tolerancePercent,
    };
  }

  let matchedRouteDistanceKm: number | null = null;
  let minDiscrepancyPercent: number | null = null;

  for (const routeKm of validRoutes) {
    let discrepancy: number;
    if (routeKm === 0) {
      discrepancy = actualDistanceKm === 0 ? 0 : 100;
    } else {
      discrepancy = clampDiscrepancyPercent((Math.abs(actualDistanceKm - routeKm) / routeKm) * 100);
    }

    if (minDiscrepancyPercent === null || discrepancy < minDiscrepancyPercent) {
      minDiscrepancyPercent = discrepancy;
      matchedRouteDistanceKm = routeKm;
    }
  }

  const withinTolerance = minDiscrepancyPercent !== null && minDiscrepancyPercent <= tolerancePercent;

  return {
    routeDistancesKm: validRoutes,
    matchedRouteDistanceKm,
    discrepancyPercent: minDiscrepancyPercent,
    withinTolerance,
    tolerancePercent,
  };
}
