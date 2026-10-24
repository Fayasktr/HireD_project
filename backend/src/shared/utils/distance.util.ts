/**
 * ==============================================================================
 * Distance & Transit Estimation Utility
 * File: distance.util.ts
 * 
 * Computes geodesic distance and estimated transit duration using the Haversine formula
 * adjusted for realistic road network tortuosity.
 * ==============================================================================
 */

const EARTH_RADIUS_KM = 6371;
const ROAD_TORTUOSITY_FACTOR = 1.25; // Real-world road route vs as-the-crow-flies
const AVERAGE_COMMERCIAL_SPEED_KMH = 30; // Typical commercial urban freight velocity

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface TransitEstimate {
  distanceKm: number;
  etaMinutes: number;
}

/**
 * Calculates estimated road distance in km and transit duration in minutes
 */
export function estimateTransit(pickup: Coordinates, drop: Coordinates): TransitEstimate {
  // If coordinates match, return zero distance
  if (
    pickup.latitude === drop.latitude &&
    pickup.longitude === drop.longitude
  ) {
    return { distanceKm: 0, etaMinutes: 0 };
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(drop.latitude - pickup.latitude);
  const dLon = toRad(drop.longitude - pickup.longitude);

  const lat1 = toRad(pickup.latitude);
  const lat2 = toRad(drop.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineKm = EARTH_RADIUS_KM * c;

  const roadDistanceKm = Number((straightLineKm * ROAD_TORTUOSITY_FACTOR).toFixed(2));
  const travelHours = roadDistanceKm / AVERAGE_COMMERCIAL_SPEED_KMH;
  const etaMinutes = Math.max(10, Math.round(travelHours * 60)); // Minimum 10 mins

  return {
    distanceKm: roadDistanceKm,
    etaMinutes,
  };
}
