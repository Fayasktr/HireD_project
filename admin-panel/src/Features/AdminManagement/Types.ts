export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | string
export type AdminStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'INACTIVE' | string

export interface AdminUser {
  id: string
  email: string
  fullName: string
  phone?: string | null
  role?: AdminRole
  isSuperAdmin: boolean
  isActive: boolean
  status?: AdminStatus
  createdAt: string
  updatedAt?: string
  lastLoginAt?: string
}

export interface AdminListParams {
  search?: string
  status?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'DEACTIVATED'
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
  role?: 'ADMIN'
}

export interface CreateAdminResult {
  admin: AdminUser
  emailDispatched: boolean
}

export interface UpdateAdminPayload {
  fullName?: string
  phone?: string | null
}

export interface UpdateAdminStatusPayload {
  isActive: boolean
  deactivationReason?: string
}
