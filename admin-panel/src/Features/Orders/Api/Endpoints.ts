export const ORDER_ENDPOINTS = {
  ORDERS: '/api/v1/staff/orders',
  TRIAGE: '/api/v1/staff/orders/triage',
  ORDER_BY_ID: (id: string) => `/api/v1/staff/orders/${id}`,
  ACCEPT: (id: string) => `/api/v1/staff/orders/${id}/accept`,
  CREDIT_DECISION: (id: string) => `/api/v1/staff/orders/${id}/credit-decision`,
  ADJUST_FARE: (id: string) => `/api/v1/staff/orders/${id}/fare`,
  REJECT: (id: string) => `/api/v1/staff/orders/${id}/reject`,
  DISPATCH: (id: string) => `/api/v1/staff/orders/${id}/dispatch`,
  REASSIGN: (tripId: string) => `/api/v1/staff/trips/${tripId}/reassign`,
  COMPANIES: '/api/v1/staff/companies',
  ANALYTICS: '/api/v1/staff/orders/analytics',
} as const
