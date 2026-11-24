import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { COMPANY_ENDPOINTS, PRICE_CHART_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'
import type {
  Company,
  CompanyDetails,
  CompanyListParams,
  CompanyListResponse,
  CreateCompanyPayload,
  UpdateCompanyPayload,
  UpdateCompanyStatusPayload,
  ScheduleCommissionPayload,
  ClientPriceChart,
  UpsertClientPriceChartPayload,
  CompanyCreditStatus,
  PriceChartMutationResponse,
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

  const companyName = raw.companyName || raw.name || ''
  const contactPerson = raw.contactPerson || raw.spoc?.name || ''
  const contactEmail = raw.contactEmail || raw.spoc?.email || ''
  const contactPhone = raw.contactPhone || raw.spoc?.phone || ''
  const address = raw.address || raw.billingAddress || ''
  const driverSplit = Number(raw.driverSplitPercent ?? raw.driverSharePct ?? raw.activeCommissionConfig?.driverSharePct ?? 0)
  const companySplit = Number(raw.companySplitPercent ?? raw.hiredSharePct ?? raw.activeCommissionConfig?.hiredSharePct ?? 0)
  const isActive = raw.isActive ?? (raw.status ? raw.status === 'ACTIVE' : true)

  // If already matches full frontend schema with spoc and activeCommissionConfig
  if (raw.spoc && raw.activeCommissionConfig) {
    return {
      ...raw,
      companyName,
      contactPerson,
      contactEmail,
      contactPhone,
      address,
      driverSplitPercent: driverSplit,
      companySplitPercent: companySplit,
      isActive,
    } as Company
  }

  return {
    id: String(raw.id),
    name: companyName,
    companyName,
    contactPerson,
    contactEmail,
    contactPhone,
    address,
    driverSplitPercent: driverSplit,
    companySplitPercent: companySplit,
    isActive,
    gstin: raw.gstin || '',
    billingAddress: address,
    status: raw.status || (isActive ? 'ACTIVE' : 'SUSPENDED'),
    notes: raw.notes || undefined,
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
    spoc: {
      id: raw.spocId || raw.spoc?.id || `spoc_${raw.id}`,
      name: contactPerson,
      email: contactEmail,
      phone: contactPhone,
      role: raw.spoc?.role || 'COMPANY_USER',
      isActive,
    },
    activeCommissionConfig: raw.activeCommissionConfig || {
      id: `cfg_${raw.id}`,
      companyId: String(raw.id),
      driverSharePct: driverSplit,
      hiredSharePct: companySplit,
      effectiveFrom: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
      status: 'ACTIVE',
      rationale: '',
    },
    commissionHistory: raw.commissionHistory || [],
    totalOrdersCount: raw.totalOrdersCount ?? 0,
    activeTripsCount: raw.activeTripsCount ?? 0,
  }
}

const inFlightCompanyRequests = new Map<string, Promise<CompanyListResponse>>()

export const companyApi = {
  getCompanies: async (params?: CompanyListParams): Promise<CompanyListResponse> => {
    const key = JSON.stringify(params || {})
    const existing = inFlightCompanyRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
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
        const rawItems = data?.items || data?.companies || (Array.isArray(data) ? data : [])
        const items = rawItems.map(normalizeCompany)

        return {
          items,
          companies: items,
          pagination: data?.pagination || {
            page: params?.page || 1,
            limit: params?.limit || items.length,
            total: data?.total ?? data?.pagination?.total ?? items.length,
            totalPages: data?.totalPages ?? data?.pagination?.totalPages ?? 1,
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
    } finally {
      inFlightCompanyRequests.delete(key)
    }
  })()

  inFlightCompanyRequests.set(key, promise)
  return promise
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

  getCompanyDetails: async (id: string): Promise<CompanyDetails> => {
    try {
      const res = await httpClient.get(COMPANY_ENDPOINTS.DETAILS(id))
      const raw = res.data?.data?.company || res.data?.data || res.data
      if (!raw) {
        throw new Error('Failed to load company details')
      }

      const driverPct = Number(
        raw.driverSplitPercent ?? raw.payoutSplit?.driverPercent ?? 0
      )
      const companyPct = Number(
        raw.companySplitPercent ?? raw.payoutSplit?.companyPercent ?? 0
      )

      return {
        id: String(raw.id || id),
        companyName: String(raw.companyName || raw.name || ''),
        contactPerson: String(raw.contactPerson || raw.contactName || raw.spoc?.name || ''),
        contactEmail: String(raw.contactEmail || raw.spoc?.email || ''),
        contactPhone: String(raw.contactPhone || raw.contactNumber || raw.spoc?.phone || ''),
        address: String(raw.address || raw.billingAddress || ''),
        notes: raw.notes ?? null,
        driverSplitPercent: driverPct,
        companySplitPercent: companyPct,
        isActive: Boolean(raw.isActive ?? (raw.status !== 'SUSPENDED')),
        createdAt: String(raw.createdAt || new Date().toISOString()),
        updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
        billingAddress: String(raw.billingAddress || raw.address || ''),
        contactName: String(raw.contactName || raw.contactPerson || raw.spoc?.name || ''),
        contactNumber: String(raw.contactNumber || raw.contactPhone || raw.spoc?.phone || ''),
        payoutSplit: {
          driverPercent: driverPct,
          companyPercent: companyPct,
        },
        totalOrders: Number(raw.totalOrders ?? 0),
        completedOrders: Number(raw.completedOrders ?? 0),
        rejectedOrders: Number(raw.rejectedOrders ?? 0),
        cancelledOrders: Number(raw.cancelledOrders ?? 0),
        totalTripAmount: Number(raw.totalTripAmount ?? 0),
        averageTripAmount:
          raw.averageTripAmount !== null && raw.averageTripAmount !== undefined
            ? Number(raw.averageTripAmount)
            : null,
        vehicles: Array.isArray(raw.vehicles)
          ? raw.vehicles.map((v: Record<string, unknown>) => ({
              name: String(v.name || v.makeAndModel || 'Vehicle'),
              number: String(v.number || v.vehicleNumber || v.plateNumber || '—'),
            }))
          : [],
      }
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

      const res = await httpClient.post(COMPANY_ENDPOINTS.COMPANIES, backendPayload)

      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateCompany: async (id: string, payload: UpdateCompanyPayload): Promise<Company> => {
    try {
      const backendPayload: {
        companyName?: string
        contactPerson?: string
        contactPhone?: string
        address?: string
        notes?: string | null
      } = {}

      const companyName = payload.name ?? (payload as unknown as Record<string, string | undefined>).companyName
      if (companyName !== undefined && companyName.trim()) {
        backendPayload.companyName = companyName.trim()
      }

      const contactPerson = payload.spocName ?? (payload as unknown as Record<string, string | undefined>).contactPerson
      if (contactPerson !== undefined && contactPerson.trim()) {
        backendPayload.contactPerson = contactPerson.trim()
      }

      const contactPhone = payload.spocPhone ?? (payload as unknown as Record<string, string | undefined>).contactPhone
      if (contactPhone !== undefined && contactPhone.trim()) {
        backendPayload.contactPhone = contactPhone.trim()
      }

      const address = payload.billingAddress ?? (payload as unknown as Record<string, string | undefined>).address
      if (address !== undefined && address.trim()) {
        backendPayload.address = address.trim()
      }

      if (payload.notes !== undefined) {
        backendPayload.notes = payload.notes && payload.notes.trim() ? payload.notes.trim() : null
      }

      const res = await httpClient.patch(COMPANY_ENDPOINTS.COMPANY(id), backendPayload)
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
        status: payload.status,
        ...(payload.reason ? { reason: payload.reason } : {}),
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
        driverSplitPercent: Number(payload.driverSharePct),
        companySplitPercent: Number(payload.hiredSharePct),
        driverSharePct: Number(payload.driverSharePct),
        hiredSharePct: Number(payload.hiredSharePct),
        effectiveFrom: payload.effectiveFrom,
        rationale: payload.rationale,
      }
      let res
      try {
        res = await httpClient.patch(COMPANY_ENDPOINTS.SPLITS(id), backendPayload)
      } catch {
        res = await httpClient.patch(COMPANY_ENDPOINTS.SPLITS(id), {
          driverSplitPercent: Number(payload.driverSharePct),
          companySplitPercent: Number(payload.hiredSharePct),
        })
      }
      const rawData = res.data?.data?.company || res.data?.data || res.data
      return normalizeCompany(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  getClientPriceChart: async (companyId?: string): Promise<ClientPriceChart | null> => {
    try {
      const res = await httpClient.get(PRICE_CHART_ENDPOINTS.CLIENT_PRICE_CHART(companyId))
      const raw = res.data?.data || res.data
      if (!raw) return null
      return {
        id: raw.id,
        name: raw.name,
        companyId: raw.companyId ?? null,
        isDefault: Boolean(raw.isDefault),
        bands: Array.isArray(raw.bands)
          ? raw.bands.map((b: Record<string, unknown>) => ({
              id: b.id ? String(b.id) : undefined,
              minDistanceKm: Number(b.minDistanceKm ?? 0),
              maxDistanceKm: b.maxDistanceKm !== null && b.maxDistanceKm !== undefined ? Number(b.maxDistanceKm) : null,
              ratePerKm: Number(b.ratePerKm ?? 0),
              baseFare: Number(b.baseFare ?? 0),
            }))
          : [],
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      }
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null) {
        const errorRecord = err as {
          response?: { status?: number }
          status?: number
          statusCode?: number
          code?: string
        }
        if (
          errorRecord.response?.status === 404 ||
          errorRecord.status === 404 ||
          errorRecord.statusCode === 404 ||
          errorRecord.code === 'NOT_FOUND'
        ) {
          return null
        }
      }
      const apiErr = toApiError(err)
      if (apiErr.status === 404 || apiErr.code === 'NOT_FOUND') {
        return null
      }
      throw apiErr
    }
  },

  upsertGlobalClientPriceChart: async (
    payload: UpsertClientPriceChartPayload
  ): Promise<PriceChartMutationResponse> => {
    try {
      const res = await httpClient.post(PRICE_CHART_ENDPOINTS.UPSERT_GLOBAL_CLIENT_PRICE_CHART, {
        name: payload.name,
        isDefault: true,
        bands: payload.bands,
      })
      const data = res.data?.data || res.data || {}
      return {
        isPendingApproval: Boolean(data.isPendingApproval),
        approvalRequestId: data.approvalRequestId ? String(data.approvalRequestId) : undefined,
        message: data.message || 'Price chart updated successfully.',
        chart: data.chart,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  upsertCompanyClientPriceChart: async (
    companyId: string,
    payload: UpsertClientPriceChartPayload
  ): Promise<PriceChartMutationResponse> => {
    try {
      const res = await httpClient.put(PRICE_CHART_ENDPOINTS.UPSERT_COMPANY_CLIENT_PRICE_CHART(companyId), {
        name: payload.name,
        isDefault: false,
        bands: payload.bands,
      })
      const data = res.data?.data || res.data || {}
      return {
        isPendingApproval: Boolean(data.isPendingApproval),
        approvalRequestId: data.approvalRequestId ? String(data.approvalRequestId) : undefined,
        message: data.message || 'Company price chart updated successfully.',
        chart: data.chart,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getCompanyCreditStatus: async (companyId: string): Promise<CompanyCreditStatus> => {
    try {
      const res = await httpClient.get(PRICE_CHART_ENDPOINTS.COMPANY_CREDIT(companyId))
      const raw = res.data?.data || res.data
      return {
        companyId: raw.companyId,
        creditLimit: Number(raw.creditLimit ?? 0),
        usedCredit: Number(raw.usedCredit ?? 0),
        reservedCredit: Number(raw.reservedCredit ?? 0),
        availableCredit: Number(raw.availableCredit ?? 0),
        isCreditExceeded: Boolean(raw.isCreditExceeded),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateCompanyCreditLimit: async (
    companyId: string,
    creditLimit: number
  ): Promise<PriceChartMutationResponse> => {
    try {
      const res = await httpClient.put(PRICE_CHART_ENDPOINTS.COMPANY_CREDIT(companyId), {
        creditLimit,
      })
      const data = res.data?.data || res.data || {}
      return {
        isPendingApproval: Boolean(data.isPendingApproval),
        approvalRequestId: data.approvalRequestId ? String(data.approvalRequestId) : undefined,
        message: data.message || 'Company credit limit updated successfully.',
        record: data.record,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },
}
