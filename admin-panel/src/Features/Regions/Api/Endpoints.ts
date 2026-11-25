export const REGION_ENDPOINTS = {
  REGIONS: '/api/v1/staff/regions',
  REGION: (id: string) => `/api/v1/staff/regions/${encodeURIComponent(id)}`,
  PUBLIC_REGIONS: '/api/v1/regions',
} as const
