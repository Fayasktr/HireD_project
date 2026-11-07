export const DRIVER_ENDPOINTS = {
  ROSTER: '/api/v1/admin/drivers',
  ONBOARDING: '/api/v1/admin/driver-onboarding',
  DRIVER_BY_ID: (id: string) => `/api/v1/admin/drivers/${id}`,
  DRIVER_BANK: (id: string) => `/api/v1/admin/drivers/${id}/bank`,
  DRIVER_AVAILABILITY: (id: string) => `/api/v1/admin/drivers/${id}/availability`,
  DOCUMENTS: (driverId: string) => `/api/v1/admin/driver-onboarding/${driverId}/documents`,
  SUBMIT_REVIEW: (driverId: string) => `/api/v1/admin/driver-onboarding/${driverId}/submit`,
  APPROVE_DOCUMENT: (driverId: string) => `/api/v1/admin/driver-onboarding/${driverId}/documents/approve`,
  REJECT_DOCUMENT: (driverId: string) => `/api/v1/admin/driver-onboarding/${driverId}/documents/reject`,
  ACTIVATE_DRIVER: (driverId: string) => `/api/v1/admin/driver-onboarding/${driverId}/activate`,
  SUSPEND_DRIVER: (id: string) => `/api/v1/admin/drivers/${id}/suspend`,
  REACTIVATE_DRIVER: (id: string) => `/api/v1/admin/drivers/${id}/reactivate`,
} as const
