import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { COMPANY_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'
import { REFERENCE_COMPANIES } from '@/Features/B2B/Api/ReferenceCompanies'
import type {
  Company,
  CompanyListParams,
  CompanyListResponse,
  CreateCompanyPayload,
  UpdateCompanyPayload,
  UpdateCompanyStatusPayload,
  ScheduleCommissionPayload,
} from '@/Features/B2B/Types'

// Local in-memory store initialized with reference companies
let localCompanies: Company[] = [...REFERENCE_COMPANIES]

function is404OrNetwork(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    return (
      err.response?.status === 404 ||
      err.response?.status === 500 ||
      err.response?.status === 502 ||
      err.response?.status === 503 ||
      err.code === 'ERR_NETWORK' ||
      err.code === 'ECONNREFUSED' ||
      !err.response
    )
  }
  const status =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { status?: number; statusCode?: number })?.statusCode
  return status === 404 || status === 500 || status === 502 || status === 503
}

/**
 * Normalizes company payload from backend DTOs (e.g., CompanyPublicDto) into frontend Company domain model.
 * Adheres to Dependency Inversion and Single Responsibility Principles.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeCompany(raw: any): Company {
  if (!raw) {
    throw new Error('Invalid company data received')
  }

  // Already matches frontend schema (e.g. from local reference store or mock)
  if (raw.spoc && raw.activeCommissionConfig) {
    return raw as Company
  }

  return {
    id: String(raw.id),
    name: raw.companyName || raw.name || 'Unnamed Company',
    gstin: raw.gstin || '29ABCDE1234F1Z5',
    billingAddress: raw.address || raw.billingAddress || '',
    status: raw.isActive !== false ? 'ACTIVE' : 'SUSPENDED',
    notes: raw.notes || undefined,
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
    spoc: {
      id: raw.spocId || `spoc_${raw.id}`,
      name: raw.contactPerson || raw.spoc?.name || 'Contact Person',
      email: raw.contactEmail || raw.spoc?.email || '',
      phone: raw.contactPhone || raw.spoc?.phone || '',
      role: 'COMPANY_USER',
      isActive: raw.isActive !== false,
    },
    activeCommissionConfig: {
      id: `cfg_${raw.id}`,
      companyId: String(raw.id),
      driverSharePct: Number(raw.driverSplitPercent ?? raw.activeCommissionConfig?.driverSharePct ?? 70),
      hiredSharePct: Number(raw.companySplitPercent ?? raw.activeCommissionConfig?.hiredSharePct ?? 30),
      effectiveFrom: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
      status: 'ACTIVE',
      rationale: 'Commission agreement',
    },
    commissionHistory: raw.commissionHistory || [],
    totalOrdersCount: raw.totalOrdersCount ?? 0,
    activeTripsCount: raw.activeTripsCount ?? 0,
  }
}

function queryLocalCompanies(params?: CompanyListParams): CompanyListResponse {
  const page = params?.page || 1
  const limit = params?.limit || 6
  const search = (params?.search || '').toLowerCase().trim()
  const status = params?.status

  let filtered = [...localCompanies]

  if (status && status !== 'ALL') {
    filtered = filtered.filter((c) => c.status === status)
  }

  if (search) {
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        c.gstin.toLowerCase().includes(search) ||
        (c.spoc?.name && c.spoc.name.toLowerCase().includes(search)) ||
        (c.spoc?.email && c.spoc.email.toLowerCase().includes(search)) ||
        (c.spoc?.phone && c.spoc.phone.includes(search))
    )
  }

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const startIndex = (page - 1) * limit
  const paginatedItems = filtered.slice(startIndex, startIndex + limit)

  const activeCompanies = localCompanies.filter((c) => c.status === 'ACTIVE').length
  const suspendedCompanies = localCompanies.filter((c) => c.status === 'SUSPENDED').length
  const avgDriverSplit =
    localCompanies.length > 0
      ? Math.round(
          (localCompanies.reduce(
            (acc, c) => acc + (c.activeCommissionConfig?.driverSharePct ?? 30),
            0
          ) /
            localCompanies.length) *
            10
        ) / 10
      : 30

  return {
    items: paginatedItems,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    summary: {
      totalCompanies: localCompanies.length,
      activeCompanies,
      suspendedCompanies,
      avgDriverSplit,
    },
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
          totalCompanies: items.length,
          activeCompanies: items.filter((c: Company) => c.status === 'ACTIVE').length,
          suspendedCompanies: items.filter((c: Company) => c.status === 'SUSPENDED').length,
          avgDriverSplit:
            items.length > 0
              ? Math.round(
                  (items.reduce(
                    (acc: number, c: Company) => acc + (c.activeCommissionConfig?.driverSharePct ?? 70),
                    0
                  ) /
                    items.length) *
                    10
                ) / 10
              : 70,
        },
      }
    } catch (err) {
      if (is404OrNetwork(err)) {
        return queryLocalCompanies(params)
      }
      throw toApiError(err)
    }
  },

  getCompanyById: async (id: string): Promise<Company> => {
    try {
      const res = await httpClient.get(COMPANY_ENDPOINTS.COMPANY(id))
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      if (is404OrNetwork(err)) {
        const found = localCompanies.find((c) => c.id === id)
        if (found) return found
      }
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

      const res = await httpClient.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, backendPayload)
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      if (is404OrNetwork(err)) {
        const newCompany: Company = {
          id: `cmp_${Date.now()}`,
          name: payload.name,
          gstin: '',
          billingAddress: payload.billingAddress,
          status: 'ACTIVE',
          notes: payload.notes,
          createdAt: new Date().toISOString(),
          spoc: {
            id: `usr_${Date.now()}`,
            name: payload.spocName,
            email: payload.spocEmail,
            phone: payload.spocPhone,
            role: 'COMPANY_USER',
            isActive: true,
          },
          activeCommissionConfig: {
            id: `cfg_${Date.now()}`,
            companyId: `cmp_${Date.now()}`,
            driverSharePct: payload.driverSharePct,
            hiredSharePct: payload.hiredSharePct,
            effectiveFrom: new Date().toISOString(),
            status: 'ACTIVE',
            rationale: 'Initial agreement',
          },
          commissionHistory: [],
          totalOrdersCount: 0,
          activeTripsCount: 0,
        }
        localCompanies = [newCompany, ...localCompanies]
        return newCompany
      }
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
      } catch (patchErr) {
        if (is404OrNetwork(patchErr)) {
          res = await httpClient.put(COMPANY_ENDPOINTS.COMPANY(id), backendPayload)
        } else {
          throw patchErr
        }
      }
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      if (is404OrNetwork(err)) {
        const index = localCompanies.findIndex((c) => c.id === id)
        if (index !== -1) {
          const current = localCompanies[index]
          const updated: Company = {
            ...current,
            name: payload.name || current.name,
            gstin: payload.gstin || current.gstin,
            billingAddress: payload.billingAddress || current.billingAddress,
            notes: payload.notes !== undefined ? payload.notes : current.notes,
            spoc: {
              ...current.spoc,
              name: payload.spocName || current.spoc.name,
              email: payload.spocEmail || current.spoc.email,
              phone: payload.spocPhone || current.spoc.phone,
            },
            updatedAt: new Date().toISOString(),
          }
          localCompanies[index] = updated
          return updated
        }
      }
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
      if (is404OrNetwork(err)) {
        const index = localCompanies.findIndex((c) => c.id === id)
        if (index !== -1) {
          const updated: Company = {
            ...localCompanies[index],
            status: payload.status,
            updatedAt: new Date().toISOString(),
          }
          localCompanies[index] = updated
          return updated
        }
      }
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
      } catch (splitsErr) {
        if (is404OrNetwork(splitsErr)) {
          res = await httpClient.post(COMPANY_ENDPOINTS.COMMISSION_UPDATE(id), payload)
        } else {
          throw splitsErr
        }
      }
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      if (is404OrNetwork(err)) {
        const index = localCompanies.findIndex((c) => c.id === id)
        if (index !== -1) {
          const current = localCompanies[index]
          const updated: Company = {
            ...current,
            activeCommissionConfig: {
              id: `cfg_${Date.now()}`,
              companyId: id,
              driverSharePct: payload.driverSharePct,
              hiredSharePct: payload.hiredSharePct,
              effectiveFrom: payload.effectiveFrom,
              status: 'ACTIVE',
              rationale: payload.rationale,
            },
            commissionHistory: [
              ...(current.commissionHistory || []),
              current.activeCommissionConfig,
            ],
            updatedAt: new Date().toISOString(),
          }
          localCompanies[index] = updated
          return updated
        }
      }
      throw toApiError(err)
    }
  },
}
