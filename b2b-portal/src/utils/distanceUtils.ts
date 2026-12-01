/**
 * Distance & ETA Transit Estimation Utilities
 *
 * Computes road distance (km) and estimated transit time (minutes) between
 * pickup and drop-off coordinates using the Haversine geodesic formula
 * adjusted with a 1.25 road tortuosity factor.
 */

export interface LocationCoordinate {
  lat: number;
  lng: number;
  address?: string;
  shortName?: string;
}

export interface TransitEstimate {
  distanceKm: number;
  etaMinutes: number;
  formattedEta: string;
}

export const DEFAULT_DISTANCE_KM = 25.4;
export const DEFAULT_ETA_MINUTES = 59;
const EARTH_RADIUS_KM = 6371;
const ROAD_TORTUOSITY_FACTOR = 1.25;

/**
 * Format minutes into a user-friendly display string:
 * e.g. 45 -> "45 mins", 60 -> "1 hr", 75 -> "1 hr 15 mins"
 */
export function formatEtaMinutes(etaMinutes: number): string {
  if (etaMinutes <= 0) return '0 mins';
  if (etaMinutes < 60) {
    return `${etaMinutes} mins`;
  }
  const hours = Math.floor(etaMinutes / 60);
  const remainingMins = etaMinutes % 60;
  if (remainingMins === 0) {
    return `${hours} hr${hours > 1 ? 's' : ''}`;
  }
  return `${hours} hr ${remainingMins} min${remainingMins > 1 ? 's' : ''}`;
}

/**
 * Calculate distance in km and transit ETA in minutes between two coordinates.
 */
export function calculateDistanceAndEta(
  pickupCoords?: { lat?: number | null; lng?: number | null } | null,
  dropCoords?: { lat?: number | null; lng?: number | null } | null
): TransitEstimate {
  if (
    !pickupCoords ||
    !dropCoords ||
    typeof pickupCoords.lat !== 'number' ||
    typeof pickupCoords.lng !== 'number' ||
    typeof dropCoords.lat !== 'number' ||
    typeof dropCoords.lng !== 'number' ||
    isNaN(pickupCoords.lat) ||
    isNaN(pickupCoords.lng) ||
    isNaN(dropCoords.lat) ||
    isNaN(dropCoords.lng)
  ) {
    return {
      distanceKm: DEFAULT_DISTANCE_KM,
      etaMinutes: DEFAULT_ETA_MINUTES,
      formattedEta: formatEtaMinutes(DEFAULT_ETA_MINUTES),
    };
  }

  // Identical coordinates
  if (pickupCoords.lat === dropCoords.lat && pickupCoords.lng === dropCoords.lng) {
    return {
      distanceKm: 0,
      etaMinutes: 0,
      formattedEta: '0 mins',
    };
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(dropCoords.lat - pickupCoords.lat);
  const dLon = toRad(dropCoords.lng - pickupCoords.lng);

  const lat1 = toRad(pickupCoords.lat);
  const lat2 = toRad(dropCoords.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineKm = EARTH_RADIUS_KM * c;

  // Road factor 1.25, rounded to 1 decimal place (minimum 1 km)
  const distanceKm = Math.max(1, Math.round(straightLineKm * ROAD_TORTUOSITY_FACTOR * 10) / 10);
  // Dynamic ETA based on commercial speed + traffic buffer (min 10 mins)
  const etaMinutes = Math.max(10, Math.round(distanceKm * 2.1 + 6));

  return {
    distanceKm,
    etaMinutes,
    formattedEta: formatEtaMinutes(etaMinutes),
  };
}
