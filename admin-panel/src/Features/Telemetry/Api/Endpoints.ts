export const TELEMETRY_ENDPOINTS = {
  LIVE_TRIPS: '/api/v1/staff/trips/live',
  LIVE_TRIP_DETAIL: (id: string) => `/api/v1/staff/trips/live/${id}`,
  CONCERNS: '/api/v1/staff/trips/concerns',
  CONCERN_ACKNOWLEDGE: (id: string) => `/api/v1/staff/trips/concerns/${encodeURIComponent(id)}/acknowledge`,
  CONCERN_APPROVE: (id: string) => `/api/v1/staff/trips/concerns/${id}/approve`,
  CONCERN_REJECT: (id: string) => `/api/v1/staff/trips/concerns/${id}/reject`,
  CLOSE_TRIP_NO_OTP: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/close-without-otp`,
} as const
