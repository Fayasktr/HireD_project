import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const COMPANY_ENDPOINTS = {
  COMPANIES: `${API_PREFIX}/staff/companies`,
  ADMIN_COMPANIES: `${API_PREFIX}/staff/companies`,
  CREATE_COMPANY: `${API_PREFIX}/staff/companies`,
  COMPANY: (id: string) => `${API_PREFIX}/staff/companies/${id}`,
  DETAILS: (id: string) => `${API_PREFIX}/staff/companies/${id}/details`,
  STATUS: (id: string) => `${API_PREFIX}/staff/companies/${id}/status`,
  SPLITS: (id: string) => `${API_PREFIX}/staff/companies/${id}/splits`,
  COMMISSION_CONFIG: (id: string) => `${API_PREFIX}/staff/companies/${id}/commission-config`,
  COMMISSION_UPDATE: (id: string) => `${API_PREFIX}/staff/companies/${id}/commission-config/update`,
} as const
