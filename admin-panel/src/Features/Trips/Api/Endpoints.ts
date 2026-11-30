export const TRIP_ENDPOINTS = {
  TRIPS: '/api/v1/staff/trips',
  LIVE: '/api/v1/staff/trips/live',
  SUMMARY: '/api/v1/staff/reports/trips-summary',
  TRIP: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}`,
  ASSIGN: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/assign`,
  REASSIGN: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/reassign`,
  CANCEL: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/cancel`,
  EDIT_PRESTART: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}`,
  OUTSOURCED_SHARE: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/outsourced-share`,
  EDIT_AMOUNT: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/amount`,
  OFFLINE_TRIP: '/api/v1/staff/trips/offline',
  PENDING_REVIEWS: '/api/v1/staff/trips/pending-reviews',
  APPROVE_OFFLINE: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/offline-approval`,
  REJECT_OFFLINE: (id: string) => `/api/v1/staff/trips/${encodeURIComponent(id)}/offline-rejection`,
} as const

export const B2C_ENDPOINTS = {
  PACKAGES: '/api/v1/staff/b2c/packages',
  PACKAGE: (id: string) => `/api/v1/staff/b2c/packages/${encodeURIComponent(id)}`,
  TRIPS: '/api/v1/staff/b2c/trips',
  OTP_LINK: (tripId: string) => `/api/v1/staff/b2c/trips/${encodeURIComponent(tripId)}/otp-link`,
  INVOICE: (tripId: string) => `/api/v1/staff/b2c/trips/${encodeURIComponent(tripId)}/invoice`,
} as const

export const ODOMETER_ENDPOINTS = {
  VERIFICATION: (tripId: string) => `/api/v1/staff/odometer/${encodeURIComponent(tripId)}`,
  DISCREPANCIES: '/api/v1/staff/odometer/discrepancies',
  RESOLVE: (tripId: string) => `/api/v1/staff/odometer/${encodeURIComponent(tripId)}/resolve`,
} as const

export const WORK_TYPE_ENDPOINTS = {
  TEMPLATES: '/api/v1/staff/work-type-templates',
  TEMPLATE: (id: string) => `/api/v1/staff/work-type-templates/${encodeURIComponent(id)}`,
  TEMPLATE_STATUS: (id: string) => `/api/v1/staff/work-type-templates/${encodeURIComponent(id)}/status`,
} as const

