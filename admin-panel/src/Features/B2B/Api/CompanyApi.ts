import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { COMPANY_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'
import type {
  Company,
  CompanyListParams,
  CompanyListResponse,
  CreateCompanyPayload,
  UpdateCompanyPayload,
  UpdateCompanyStatusPayload,
  ScheduleCommissionPayload,
} from '@/Features/B2B/Types/Index'

export const companyApi = {
  getCompanies: async (params?: CompanyListParams): Promise<CompanyListResponse> => {
    try {
      const res = await httpClient.get(COMPANY_ENDPOINTS.COMPANIES, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  getCompanyById: async (id: string): Promise<Company> => {
    try {
      const res = await httpClient.get(COMPANY_ENDPOINTS.COMPANY(id))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  createCompany: async (payload: CreateCompanyPayload): Promise<Company> => {
    try {
      const res = await httpClient.post(COMPANY_ENDPOINTS.COMPANIES, payload)
      return res.data?.data?.company || res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateCompany: async (id: string, payload: UpdateCompanyPayload): Promise<Company> => {
    try {
      const res = await httpClient.put(COMPANY_ENDPOINTS.COMPANY(id), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateStatus: async (id: string, payload: UpdateCompanyStatusPayload): Promise<Company> => {
    try {
      const res = await httpClient.patch(COMPANY_ENDPOINTS.STATUS(id), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  scheduleCommissionUpdate: async (id: string, payload: ScheduleCommissionPayload): Promise<Company> => {
    try {
      const res = await httpClient.post(COMPANY_ENDPOINTS.COMMISSION_UPDATE(id), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
