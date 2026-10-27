export const TELEMETRY_ENDPOINTS = {
  LIVE_TRIPS: '/api/v1/admin/trips/live',
  LIVE_TRIP_DETAIL: (id: string) => `/api/v1/admin/trips/live/${id}`,
} as const
