export const APPROVALS_ENDPOINTS = {
  BASE: '/api/v1/staff/approvals',
  DETAIL: (id: string) => `/api/v1/staff/approvals/${id}`,
  DECIDE: (id: string) => `/api/v1/staff/approvals/${id}/decide`,
} as const
