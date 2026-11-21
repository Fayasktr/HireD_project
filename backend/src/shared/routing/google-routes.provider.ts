import { Coordinates } from '@shared/utils/distance.util.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  HaversineRouteDistanceProvider,
  IRouteDistanceProvider,
  RouteOption,
} from './route-distance.provider.js';

const GOOGLE_ROUTES_ENDPOINT = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const GOOGLE_ROUTES_FIELD_MASK = 'routes.distanceMeters,routes.duration,routes.description';
const DEFAULT_TIMEOUT_MS = 5000;

interface GoogleRouteResponseItem {
  distanceMeters?: number;
  duration?: string;
  description?: string;
}

interface GoogleRoutesApiResponse {
  routes?: GoogleRouteResponseItem[];
}

export interface GoogleRoutesProviderOptions {
  apiKey?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  fallback?: IRouteDistanceProvider;
}

// parse protobuf duration string like "1800s" into minutes
function parseDurationMinutes(duration?: string): number {
  if (!duration) return 0;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(duration.trim());
  if (!match) return 0;
  return Math.max(0, Math.round(Number(match[1]) / 60));
}

function isValidCoordinate(point: Coordinates): boolean {
  return (
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180
  );
}

// fetch alternative driving routes via Google Routes API v2
export class GoogleRoutesProvider implements IRouteDistanceProvider {
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly fallback: IRouteDistanceProvider;

  constructor(options: GoogleRoutesProviderOptions = {}) {
    this.apiKey = options.apiKey?.trim() ?? '';
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = options.fetchFn ?? fetch;
    this.fallback = options.fallback ?? new HaversineRouteDistanceProvider();
  }

  async getAlternativeRoutes(origin: Coordinates, destination: Coordinates): Promise<RouteOption[]> {
    if (!isValidCoordinate(origin) || !isValidCoordinate(destination)) {
      logger.warn({ origin, destination }, 'Invalid coordinates for route lookup');
      return [];
    }

    if (!this.apiKey) {
      logger.warn('GOOGLE_MAPS_API_KEY not configured; falling back to Haversine route estimate');
      return this.fallback.getAlternativeRoutes(origin, destination);
    }

    try {
      const response = await this.fetchFn(GOOGLE_ROUTES_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': this.apiKey,
          'X-Goog-FieldMask': GOOGLE_ROUTES_FIELD_MASK,
        },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: origin.latitude, longitude: origin.longitude },
            },
          },
          destination: {
            location: {
              latLng: { latitude: destination.latitude, longitude: destination.longitude },
            },
          },
          travelMode: 'DRIVE',
          computeAlternativeRoutes: true,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        logger.warn({ status: response.status }, 'Google Routes API returned non-OK status; using fallback');
        return this.fallback.getAlternativeRoutes(origin, destination);
      }

      const payload = (await response.json()) as GoogleRoutesApiResponse;
      const routes = (payload.routes ?? [])
        .filter((route) => typeof route.distanceMeters === 'number' && Number.isFinite(route.distanceMeters) && route.distanceMeters >= 0)
        .map((route) => ({
          distanceKm: Number(((route.distanceMeters as number) / 1000).toFixed(2)),
          durationMinutes: parseDurationMinutes(route.duration),
          ...(route.description ? { description: route.description } : {}),
        }));

      if (routes.length === 0) {
        logger.warn('Google Routes API returned no routes; using fallback');
        return this.fallback.getAlternativeRoutes(origin, destination);
      }

      return routes;
    } catch (err) {
      logger.warn({ err }, 'Google Routes API request failed; using fallback');
      return this.fallback.getAlternativeRoutes(origin, destination);
    }
  }
}
