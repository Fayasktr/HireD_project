import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const COMPANY_ENDPOINTS = {
  COMPANIES: `${API_PREFIX}/admin/companies`,
  COMPANY: (id: string) => `${API_PREFIX}/admin/companies/${id}`,
  STATUS: (id: string) => `${API_PREFIX}/admin/companies/${id}/status`,
  COMMISSION_CONFIG: (id: string) => `${API_PREFIX}/admin/companies/${id}/commission-config`,
  COMMISSION_UPDATE: (id: string) => `${API_PREFIX}/admin/companies/${id}/commission-config/update`,
} as const
