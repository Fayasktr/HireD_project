import { httpClient } from '@/lib/http/client'
import { toApiError } from '@/lib/http/errors'
import { ADMIN_ENDPOINTS } from '@/features/admin-management/api/endpoints'
import type {
  AdminUser,
  AdminListParams,
  AdminListResponse,
  CreateAdminPayload,
  UpdateAdminPayload,
  UpdateAdminStatusPayload,
} from '@/features/admin-management/types'

interface RawAdminItem {
  id?: string
  _id?: string
  email?: string
  fullName?: string
  name?: string
  phone?: string
  isSuperAdmin?: boolean
  role?: string
  isActive?: boolean
  status?: string
  createdAt?: string
  lastLoginAt?: string
}

function mapRawAdminItem(raw: RawAdminItem): AdminUser {
  return {
    id: String(raw.id || raw._id || ''),
    email: String(raw.email || ''),
    fullName: String(raw.fullName || raw.name || raw.email || ''),
    phone: raw.phone || undefined,
    isSuperAdmin: Boolean(
      raw.isSuperAdmin || raw.role === 'super_admin' || raw.role === 'superadmin'
    ),
    isActive:
      typeof raw.isActive === 'boolean'
        ? raw.isActive
        : raw.status !== 'INACTIVE' && raw.status !== 'inactive',
    createdAt: String(raw.createdAt || new Date().toISOString()),
    lastLoginAt: raw.lastLoginAt || undefined,
  }
}

export const adminApi = {
  async getAdmins(params: AdminListParams = {}): Promise<AdminListResponse> {
    try {
      const res = await httpClient.get(ADMIN_ENDPOINTS.ADMINS, { params })
      const rawData = res.data?.data || res.data
      const rawItems: RawAdminItem[] = rawData?.items || rawData || []
      return {
        items: rawItems.map(mapRawAdminItem),
        page: Number(rawData?.page || params.page || 1),
        limit: Number(rawData?.limit || params.limit || 10),
        total: Number(rawData?.total ?? rawItems.length),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createAdmin(payload: CreateAdminPayload): Promise<AdminUser> {
    try {
      // Explicitly send ONLY fullName, email, phone (never isSuperAdmin, role, password)
      const sanitizedBody = {
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone?.trim() || undefined,
      }
      const res = await httpClient.post(ADMIN_ENDPOINTS.ADMINS, sanitizedBody)
      const rawData = res.data?.data || res.data
      return mapRawAdminItem(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateAdmin(id: string, payload: UpdateAdminPayload): Promise<AdminUser> {
    try {
      const sanitizedBody = {
        fullName: payload.fullName?.trim(),
        phone: payload.phone?.trim(),
      }
      const res = await httpClient.put(ADMIN_ENDPOINTS.ADMIN(id), sanitizedBody)
      const rawData = res.data?.data || res.data
      return mapRawAdminItem(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateAdminStatus(id: string, payload: UpdateAdminStatusPayload): Promise<AdminUser> {
    try {
      const res = await httpClient.patch(ADMIN_ENDPOINTS.STATUS(id), payload)
      const rawData = res.data?.data || res.data
      return mapRawAdminItem(rawData)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async resetAdminPassword(id: string): Promise<{ message: string }> {
    try {
      const res = await httpClient.post(ADMIN_ENDPOINTS.PASSWORD_RESET(id))
      return { message: res.data?.message || 'Reset link sent.' }
    } catch (err) {
      throw toApiError(err)
    }
  },
}
