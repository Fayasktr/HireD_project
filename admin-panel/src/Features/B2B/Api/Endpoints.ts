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
  COMPANY_CREDIT_SUMMARY: (id: string) => `${API_PREFIX}/staff/companies/${id}/credit`,
  COMPANY_CREDIT_ADJUSTMENTS: (id: string) => `${API_PREFIX}/staff/companies/${id}/credit/adjustments`,
  COMPANY_CREDIT_HISTORY: (id: string) => `${API_PREFIX}/staff/companies/${id}/credit/history`,
} as const

export const PRICE_CHART_ENDPOINTS = {
  CLIENT_PRICE_CHART: (companyId?: string) =>
    companyId
      ? `${API_PREFIX}/staff/price-charts/client?companyId=${encodeURIComponent(companyId)}`
      : `${API_PREFIX}/staff/price-charts/client`,
  UPSERT_GLOBAL_CLIENT_PRICE_CHART: `${API_PREFIX}/staff/price-charts/client`,
  UPSERT_COMPANY_CLIENT_PRICE_CHART: (companyId: string) =>
    `${API_PREFIX}/staff/price-charts/client/${companyId}`,
  COMPANY_CREDIT: (companyId: string) => `${API_PREFIX}/staff/price-charts/credit/${companyId}`,
} as const

