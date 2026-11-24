export const TRIP_ENDPOINTS = {
  TRIPS: '/api/v1/staff/trips',
  LIVE: '/api/v1/staff/trips/live',
  SUMMARY: '/api/v1/staff/reports/trips-summary',
  TRIP: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}`,
  ASSIGN: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/assign`,
  REASSIGN: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/reassign`,
  CANCEL: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/cancel`,
} as const

export const ODOMETER_ENDPOINTS = {
  VERIFICATION: (tripId: string) => `/api/v1/staff/odometer/${encodeURIComponent(tripId)}`,
  DISCREPANCIES: '/api/v1/staff/odometer/discrepancies',
  RESOLVE: (tripId: string) => `/api/v1/staff/odometer/${encodeURIComponent(tripId)}/resolve`,
} as const

