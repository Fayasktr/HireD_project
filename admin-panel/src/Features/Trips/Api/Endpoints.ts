export const TRIP_ENDPOINTS = {
  TRIPS: '/api/v1/admin/trips',
  LIVE: '/api/v1/admin/trips/live',
  SUMMARY: '/api/v1/admin/reports/trips-summary',
  TRIP: (id: string) => `/api/v1/admin/trips/${encodeURIComponent(id)}`,
  ASSIGN: (id: string) => `/api/v1/admin/trips/${encodeURIComponent(id)}/assign`,
  REASSIGN: (id: string) => `/api/v1/admin/trips/${encodeURIComponent(id)}/reassign`,
  CANCEL: (id: string) => `/api/v1/admin/trips/${encodeURIComponent(id)}/cancel`,
} as const
