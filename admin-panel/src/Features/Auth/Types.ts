export interface AuthAdmin {
  id: string
  email: string
  name: string
  isSuperAdmin: boolean
  role?: string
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
