import { GoogleRoutesProvider } from '@shared/routing/google-routes.provider.js';
import {
  HaversineRouteDistanceProvider,
  type IRouteDistanceProvider,
} from '@shared/routing/route-distance.provider.js';

/** Google Routes when keyed; otherwise Haversine so close always has a pickup→drop reference. */
export function resolveDriverTripRouteDistanceProvider(
  mapsApiKey: string | undefined,
): IRouteDistanceProvider {
  if (mapsApiKey) {
    return new GoogleRoutesProvider({ apiKey: mapsApiKey });
  }
  return new HaversineRouteDistanceProvider();
}
