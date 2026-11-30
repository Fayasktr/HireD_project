export const TELEMETRY_ENDPOINTS = {
  LIVE_TRIPS: '/api/v1/staff/trips/live',
  LIVE_TRIP_DETAIL: (id: string) => `/api/v1/staff/trips/live/${id}`,
  CLOSE_TRIP_NO_OTP: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/close-without-otp`,
} as const
