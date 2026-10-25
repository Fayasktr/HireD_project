import axios from 'axios'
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
} from '@/Features/B2B/Types'

/**
 * Normalizes company payload from backend DTOs into frontend Company domain model.
 * Adheres to Dependency Inversion and Single Responsibility Principles.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeCompany(raw: any): Company {
  if (!raw) {
    throw new Error('Invalid company data received')
  }

  // Already matches frontend schema
  if (raw.spoc && raw.activeCommissionConfig) {
    return raw as Company
  }

  return {
    id: String(raw.id),
    name: raw.companyName || raw.name || '',
    gstin: raw.gstin || '',
    billingAddress: raw.address || raw.billingAddress || '',
    status: raw.status || (raw.isActive !== false ? 'ACTIVE' : 'SUSPENDED'),
    notes: raw.notes || undefined,
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
    spoc: {
      id: raw.spocId || raw.spoc?.id || `spoc_${raw.id}`,
      name: raw.contactPerson || raw.spoc?.name || '',
      email: raw.contactEmail || raw.spoc?.email || '',
      phone: raw.contactPhone || raw.spoc?.phone || '',
      role: raw.spoc?.role || 'COMPANY_USER',
      isActive: raw.spoc?.isActive ?? (raw.isActive !== false),
    },
    activeCommissionConfig: raw.activeCommissionConfig || {
      id: `cfg_${raw.id}`,
      companyId: String(raw.id),
      driverSharePct: Number(raw.driverSplitPercent ?? 0),
      hiredSharePct: Number(raw.companySplitPercent ?? 0),
      effectiveFrom: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
      status: 'ACTIVE',
      rationale: '',
    },
    commissionHistory: raw.commissionHistory || [],
    totalOrdersCount: raw.totalOrdersCount ?? 0,
    activeTripsCount: raw.activeTripsCount ?? 0,
  }
}

export const companyApi = {
  getCompanies: async (params?: CompanyListParams): Promise<CompanyListResponse> => {
    try {
      const queryParams: Record<string, unknown> = {}
      if (params?.page) queryParams.page = params.page
      if (params?.limit) queryParams.limit = params.limit
      if (params?.search) queryParams.search = params.search
      if (params?.status && params.status !== 'ALL') {
        queryParams.isActive = params.status === 'ACTIVE'
        queryParams.status = params.status
      }

      const res = await httpClient.get(COMPANY_ENDPOINTS.COMPANIES, { params: queryParams })
      const data = res.data?.data || res.data
      const rawItems = data?.items || (Array.isArray(data) ? data : [])
      const items = rawItems.map(normalizeCompany)

      return {
        items,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || items.length,
          total: data?.total ?? items.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: data?.summary || {
          totalCompanies: data?.pagination?.total ?? items.length,
          activeCompanies: items.filter((c: Company) => c.status === 'ACTIVE').length,
          suspendedCompanies: items.filter((c: Company) => c.status === 'SUSPENDED').length,
          avgDriverSplit:
            items.length > 0
              ? Math.round(
                  (items.reduce(
                    (acc: number, c: Company) => acc + (c.activeCommissionConfig?.driverSharePct ?? 0),
                    0
                  ) /
                    items.length) *
                    10
                ) / 10
              : 0,
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getCompanyById: async (id: string): Promise<Company> => {
    try {
      const res = await httpClient.get(COMPANY_ENDPOINTS.COMPANY(id))
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  createCompany: async (payload: CreateCompanyPayload): Promise<Company> => {
    try {
      const backendPayload: {
        companyName: string
        contactPerson: string
        contactEmail: string
        contactPhone: string
        address: string
        driverSplitPercent: number
        companySplitPercent: number
        notes?: string
      } = {
        companyName: payload.name,
        contactPerson: payload.spocName,
        contactEmail: payload.spocEmail,
        contactPhone: payload.spocPhone,
        address: payload.billingAddress,
        driverSplitPercent: Number(payload.driverSharePct),
        companySplitPercent: Number(payload.hiredSharePct),
      }

      if (payload.notes && payload.notes.trim()) {
        backendPayload.notes = payload.notes.trim()
      }

      let res
      try {
        res = await httpClient.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, backendPayload)
      } catch (adminPostErr: unknown) {
        if (axios.isAxiosError(adminPostErr) && adminPostErr?.response?.status === 404) {
          res = await httpClient.post(COMPANY_ENDPOINTS.COMPANIES, backendPayload)
        } else {
          throw adminPostErr
        }
      }

      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateCompany: async (id: string, payload: UpdateCompanyPayload): Promise<Company> => {
    try {
      const backendPayload = {
        companyName: payload.name,
        contactPerson: payload.spocName,
        contactPhone: payload.spocPhone,
        address: payload.billingAddress,
        notes: payload.notes,
        ...payload,
      }
      let res
      try {
        res = await httpClient.patch(COMPANY_ENDPOINTS.COMPANY(id), backendPayload)
      } catch {
        res = await httpClient.put(COMPANY_ENDPOINTS.COMPANY(id), backendPayload)
      }
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateStatus: async (id: string, payload: UpdateCompanyStatusPayload): Promise<Company> => {
    try {
      const backendPayload = {
        isActive: payload.status === 'ACTIVE',
        reason: payload.reason,
        status: payload.status,
      }
      const res = await httpClient.patch(COMPANY_ENDPOINTS.STATUS(id), backendPayload)
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  scheduleCommissionUpdate: async (
    id: string,
    payload: ScheduleCommissionPayload
  ): Promise<Company> => {
    try {
      const backendPayload = {
        driverSplitPercent: payload.driverSharePct,
        companySplitPercent: payload.hiredSharePct,
        ...payload,
      }
      let res
      try {
        res = await httpClient.patch(COMPANY_ENDPOINTS.SPLITS(id), backendPayload)
      } catch {
        res = await httpClient.post(COMPANY_ENDPOINTS.COMMISSION_UPDATE(id), payload)
      }
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },
}
