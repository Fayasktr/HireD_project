/**
 * Google Maps Platform Configuration
 * Reads MAP_API, GOOGLE_MAPS_API_KEY, and GOOGLE_MAPS_MAP_ID from environment
 * (supporting bare GOOGLE_MAPS_*, MAP_*, and VITE_*-prefixed variants).
 */
export const GOOGLE_MAPS_API_KEY = (
  (import.meta.env.MAP_API as string | undefined) ||
  (import.meta.env.GOOGLE_MAPS_API_KEY as string | undefined) ||
  (import.meta.env.VITE_MAP_API as string | undefined) ||
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)
)?.trim() || '';

export const MAP_API = GOOGLE_MAPS_API_KEY;

export const GOOGLE_MAPS_MAP_ID = (
  (import.meta.env.GOOGLE_MAPS_MAP_ID as string | undefined) ||
  (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)
)?.trim() || '831f06371e051bc6cb7394be';

/**
 * Checks whether a valid Google Maps API Key has been provided in the environment.
 */
export const isGoogleMapsConfigured = (): boolean => Boolean(GOOGLE_MAPS_API_KEY);

/**
 * Standard usage attribution ID for Google Maps Platform tracking.
 */
export const GMP_INTERNAL_USAGE_ATTRIBUTION_ID = 'gmp_git_agentskills_v1';
