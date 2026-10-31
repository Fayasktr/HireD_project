import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { ADMIN_ENDPOINTS } from '@/Features/AdminManagement/Api/Endpoints'
import type {
  AdminUser,
  AdminListParams,
  AdminListResponse,
  CreateAdminPayload,
  CreateAdminResult,
  UpdateAdminPayload,
  UpdateAdminStatusPayload,
} from '@/Features/AdminManagement/Types'

interface RawAdminItem {
  id?: string
  _id?: string
  email?: string
  fullName?: string
  name?: string
  phone?: string | null
  isSuperAdmin?: boolean
  role?: string
  isActive?: boolean
  status?: string
  createdAt?: string
  updatedAt?: string
  lastLoginAt?: string
}

function mapRawAdminItem(raw: RawAdminItem): AdminUser {
  const isSuperAdmin = Boolean(
    raw.isSuperAdmin || raw.role === 'SUPER_ADMIN' || raw.role === 'super_admin'
  )
  const isActive =
    typeof raw.isActive === 'boolean'
      ? raw.isActive
      : raw.status === 'ACTIVE'

  return {
    id: String(raw.id || raw._id || ''),
    email: String(raw.email || ''),
    fullName: String(
      raw.fullName || raw.name || (raw.email ? raw.email.split('@')[0] : '')
    ),
    phone: raw.phone ?? null,
    role: raw.role || (isSuperAdmin ? 'SUPER_ADMIN' : 'ADMIN'),
    isSuperAdmin,
    isActive,
    status: raw.status || (isActive ? 'ACTIVE' : 'DEACTIVATED'),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
    lastLoginAt: raw.lastLoginAt || undefined,
  }
}

const inFlightAdminRequests = new Map<string, Promise<AdminListResponse>>()

export const adminApi = {
  async getAdmins(params: AdminListParams = {}): Promise<AdminListResponse> {
    const key = JSON.stringify(params)
    const existing = inFlightAdminRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
      try {
        const res = await httpClient.get(ADMIN_ENDPOINTS.ADMINS, { params })
        const rawData = res.data?.data || res.data
        const rawItems: RawAdminItem[] = rawData?.items || (Array.isArray(rawData) ? rawData : [])
        return {
          items: rawItems.map(mapRawAdminItem),
          page: Number(rawData?.page || params.page || 1),
          limit: Number(rawData?.limit || params.limit || 10),
          total: Number(rawData?.total ?? rawItems.length),
        }
      } catch (err) {
        throw toApiError(err)
      } finally {
        inFlightAdminRequests.delete(key)
      }
    })()

    inFlightAdminRequests.set(key, promise)
    return promise
  },

  async createAdmin(payload: CreateAdminPayload): Promise<CreateAdminResult> {
    try {
      const sanitizedBody: {
        fullName?: string
        email: string
        phone?: string
        role?: 'ADMIN'
      } = {
        email: payload.email.trim().toLowerCase(),
      }
      if (payload.fullName && payload.fullName.trim()) {
        sanitizedBody.fullName = payload.fullName.trim()
      }
      if (payload.phone && payload.phone.trim()) {
        sanitizedBody.phone = payload.phone.trim()
      }
      if (payload.role) {
        sanitizedBody.role = payload.role
      }
      const res = await httpClient.post(ADMIN_ENDPOINTS.ADMINS, sanitizedBody)
      const data = res.data?.data || res.data
      const rawAdmin = data?.admin || data
      return {
        admin: mapRawAdminItem(rawAdmin),
        emailDispatched: Boolean(data?.emailDispatched ?? true),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateAdmin(id: string, payload: UpdateAdminPayload): Promise<AdminUser> {
    try {
      const sanitizedBody: { phone?: string | null; fullName?: string } = {}
      if (payload.fullName && payload.fullName.trim()) {
        sanitizedBody.fullName = payload.fullName.trim()
      }
      if (payload.phone !== undefined) {
        sanitizedBody.phone = payload.phone && payload.phone.trim() ? payload.phone.trim() : null
      }
      const res = await httpClient.put(ADMIN_ENDPOINTS.ADMIN(id), sanitizedBody)
      const data = res.data?.data || res.data
      const rawAdmin = data?.admin || data
      return mapRawAdminItem(rawAdmin)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateAdminStatus(id: string, payload: UpdateAdminStatusPayload): Promise<AdminUser> {
    try {
      const body: { isActive: boolean; deactivationReason?: string } = {
        isActive: Boolean(payload.isActive),
      }
      if (payload.deactivationReason) {
        body.deactivationReason = payload.deactivationReason
      }
      const res = await httpClient.patch(ADMIN_ENDPOINTS.STATUS(id), body)
      const data = res.data?.data || res.data
      const rawAdmin = data?.admin || data
      return mapRawAdminItem(rawAdmin)
    } catch (err) {
      throw toApiError(err)
    }
  },
}
