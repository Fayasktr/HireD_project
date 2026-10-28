export const ORDER_ENDPOINTS = {
  ORDERS: '/api/v1/admin/orders',
  TRIAGE: '/api/v1/admin/orders/triage',
  ORDER_BY_ID: (id: string) => `/api/v1/admin/orders/${id}`,
  ACCEPT: (id: string) => `/api/v1/admin/orders/${id}/accept`,
  ADJUST_FARE: (id: string) => `/api/v1/admin/orders/${id}/fare`,
  REJECT: (id: string) => `/api/v1/admin/orders/${id}/reject`,
  DISPATCH: (id: string) => `/api/v1/admin/orders/${id}/dispatch`,
  REASSIGN: (tripId: string) => `/api/v1/admin/trips/${tripId}/reassign`,
  COMPANIES: '/api/v1/admin/companies',
  ANALYTICS: '/api/v1/admin/orders/analytics',
} as const
