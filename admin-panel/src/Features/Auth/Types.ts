import type { AdminRole } from './Utils/Permissions'

export type { AdminRole }

export interface AuthAdmin {
  id: string
  email: string
  name: string
  isSuperAdmin: boolean
  role?: AdminRole | string
  regions?: string[]
  regionIds?: string[]
  leadHeadApprovals?: string[]
  canCreateBackdatedTrips?: boolean
  canViewPrices?: boolean
}

export interface LoginPayload {
  email: string
  password: string
}

export interface Session {
  accessToken: string
  expiresIn: number
  admin?: AuthAdmin
}

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated'

export interface SetPasswordPayload {
  token: string
  newPassword: string
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}

export interface ForgotPasswordPayload {
  email: string
  companyWebsite?: string
}
