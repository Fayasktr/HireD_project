/**
 * Google Maps Platform Configuration for HireD Admin Panel
 * Reads VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAPS_MAP_ID from environment.
 */
export const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || ''

export const GOOGLE_MAPS_MAP_ID =
  (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID'

/**
 * Checks whether a valid Google Maps API Key has been provided in the environment.
 */
export const isGoogleMapsConfigured = (): boolean => Boolean(GOOGLE_MAPS_API_KEY)

/**
 * Standard usage attribution ID for Google Maps Platform tracking.
 */
export const GMP_INTERNAL_USAGE_ATTRIBUTION_ID = 'gmp_git_agentskills_v1'
