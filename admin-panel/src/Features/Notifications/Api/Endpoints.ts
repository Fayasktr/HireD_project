export const NOTIFICATION_ENDPOINTS = {
  BASE: '/api/v1/staff/notifications',
  UNREAD: '/api/v1/staff/notifications/unread',
  READ: '/api/v1/staff/notifications/read',
  MARK_ALL_READ: '/api/v1/staff/notifications/mark-all-read',
  MARK_READ: (id: string) => `/api/v1/staff/notifications/${id}/read`,
  DEVICE_TOKEN: '/api/v1/staff/notifications/device-token',
} as const
