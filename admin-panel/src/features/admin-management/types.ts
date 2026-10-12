export interface AdminUser {
  id: string
  email: string
  fullName: string
  phone?: string
  isSuperAdmin: boolean
  isActive: boolean
  createdAt: string
  lastLoginAt?: string
}

export interface AdminListParams {
  search?: string
  status?: 'ACTIVE' | 'INACTIVE'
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
  fullName: string
  email: string
  phone?: string
}

export interface UpdateAdminPayload {
  fullName?: string
  phone?: string
}

export interface UpdateAdminStatusPayload {
  isActive: boolean
  deactivationReason?: string
}
