import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const ADMIN_ENDPOINTS = {
  ADMINS: `${API_PREFIX}/staff/members`,
  ADMIN: (id: string) => `${API_PREFIX}/staff/members/${id}`,
  STATUS: (id: string) => `${API_PREFIX}/staff/members/${id}/status`,
} as const
