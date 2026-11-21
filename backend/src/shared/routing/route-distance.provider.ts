import { Coordinates, estimateTransit } from '@shared/utils/distance.util.js';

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
