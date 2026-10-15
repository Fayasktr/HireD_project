import { API_PREFIX } from '@/Features/Auth/api/Endpoints'

export const ADMIN_ENDPOINTS = {
  ADMINS: `${API_PREFIX}/super-admin/admins`,
  ADMIN: (id: string) => `${API_PREFIX}/super-admin/admins/${id}`,
  STATUS: (id: string) => `${API_PREFIX}/super-admin/admins/${id}/status`,
  PASSWORD_RESET: (id: string) => `${API_PREFIX}/super-admin/admins/${id}/password-reset`,
} as const
