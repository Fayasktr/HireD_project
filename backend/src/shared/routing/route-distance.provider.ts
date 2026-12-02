import { Coordinates, estimateTransit } from '@/shared/utils/distance.util.js';
import { logger } from '@/shared/utils/logger.util.js';

export interface RouteOption {
  distanceKm: number;
  durationMinutes: number;
  description?: string;
}

export interface IRouteDistanceProvider {
  getAlternativeRoutes(origin: Coordinates, destination: Coordinates): Promise<RouteOption[]>;
}

// fallback provider using geodesic estimate
export class HaversineRouteDistanceProvider implements IRouteDistanceProvider {
  async getAlternativeRoutes(origin: Coordinates, destination: Coordinates): Promise<RouteOption[]> {
    const estimate = estimateTransit(origin, destination);
    return [
      {
        distanceKm: estimate.distanceKm,
        durationMinutes: estimate.etaMinutes,
        description: 'Estimated route',
      },
    ];
  }
}

// resolve primary route distance and ETA with Haversine fallback on empty or failed lookup
export async function resolvePrimaryRouteMetrics(
  provider: IRouteDistanceProvider,
  origin: Coordinates,
  destination: Coordinates,
): Promise<{ distanceKm: number; etaMinutes: number }> {
  try {
    const routes = await provider.getAlternativeRoutes(origin, destination);
    if (routes.length > 0) {
      return {
        distanceKm: routes[0].distanceKm,
        etaMinutes: routes[0].durationMinutes,
      };
    }
    logger.warn({ origin, destination }, 'Route provider returned no routes; falling back to Haversine');
  } catch (err) {
    logger.warn({ err, origin, destination }, 'Route provider failed; falling back to Haversine');
  }

  return estimateTransit(origin, destination);
}
