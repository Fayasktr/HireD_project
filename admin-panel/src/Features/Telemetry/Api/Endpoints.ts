export const TELEMETRY_ENDPOINTS = {
  LIVE_TRIPS: '/api/v1/admin/trips/live',
  LIVE_TRIP_DETAIL: (id: string) => `/api/v1/admin/trips/live/${id}`,
  CONCERNS: '/api/v1/admin/trips/concerns',
  CONCERN_APPROVE: (id: string) => `/api/v1/admin/trips/concerns/${id}/approve`,
  CONCERN_REJECT: (id: string) => `/api/v1/admin/trips/concerns/${id}/reject`,
  CLOSE_TRIP_NO_OTP: (id: string) => `/api/v1/admin/trips/${encodeURIComponent(id)}/close-without-otp`,
} as const
