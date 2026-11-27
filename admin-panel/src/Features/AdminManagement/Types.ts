import type { AdminRole } from '@/Features/Auth/Utils/Permissions'

export type { AdminRole }
export type AdminStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'INACTIVE' | string

export interface StaffRegionSummary {
  id: string
  name: string
  code: string
}

export interface AdminUser {
  id: string
  email: string
  fullName: string
  phone?: string | null
  role?: AdminRole
  regionIds?: string[]
  regions?: Array<StaffRegionSummary | string>
  canViewPrices?: boolean
  isSuperAdmin: boolean
  isActive: boolean
  status?: AdminStatus
  createdAt: string
  updatedAt?: string
  lastLoginAt?: string
}

export interface AdminListParams {
  search?: string
  status?: 'ACTIVE' | 'INVITED' | 'INACTIVE' | 'SUSPENDED' | 'DEACTIVATED'
  regionId?: string
  page?: number
  limit?: number
}

export interface AdminListResponse {
  items: AdminUser[]
  page: number
  limit: number
  total: number
}

export interface CreateAdminPayload {
  fullName?: string
  email: string
  phone?: string | null
  role?: AdminRole | string
  regionIds?: string[]
  regions?: string[]
  canViewPrices?: boolean
}

export interface CreateAdminResult {
  admin: AdminUser
  emailDispatched: boolean
}

export interface UpdateAdminPayload {
  fullName?: string
  phone?: string | null
  role?: AdminRole | string
  regionIds?: string[]
  regions?: string[]
  canViewPrices?: boolean
}

export interface UpdateAdminStatusPayload {
  isActive: boolean
  deactivationReason?: string
}
