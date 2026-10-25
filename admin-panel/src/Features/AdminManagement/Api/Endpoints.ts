import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const ADMIN_ENDPOINTS = {
  ADMINS: `${API_PREFIX}/admin/admins`,
  ADMIN: (id: string) => `${API_PREFIX}/admin/admins/${id}`,
  STATUS: (id: string) => `${API_PREFIX}/admin/admins/${id}/status`,
} as const
