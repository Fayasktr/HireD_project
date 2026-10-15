import { httpClient } from '@/Lib/Http/Client'
import { toApiError, ApiError } from '@/Lib/Http/Errors'
import { AUTH_ENDPOINTS } from '@/Features/Auth/api/Endpoints'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import type { AuthAdmin, LoginPayload, Session, SetPasswordPayload, ChangePasswordPayload } from '@/Features/Auth/Types'


interface RawAdminData {
  id?: string
  _id?: string
  email?: string
  name?: string
  fullName?: string
  role?: string
  isSuperAdmin?: boolean
}

interface RawAuthData {
  accessToken?: string
  token?: string
  expiresIn?: number
  user?: RawAdminData
  admin?: RawAdminData
}

interface RawResponse {
  status?: string
  success?: boolean
  data?: RawAuthData | RawAdminData
}

function mapRawAdmin(raw: RawAdminData | undefined): AuthAdmin | undefined {
  if (!raw) return undefined
  return {
    id: String(raw.id || raw._id || ''),
    email: String(raw.email || ''),
    name: String(raw.name || raw.fullName || raw.email || ''),
    isSuperAdmin: Boolean(
      raw.isSuperAdmin || raw.role === 'super_admin' || raw.role === 'superadmin' || raw.role === 'SUPER_ADMIN'
    ),
    role: raw.role,
  }
}

function mapRawSession(raw: unknown): Session {
  const resp = raw as RawResponse
  const data = (resp?.data ? resp.data : resp) as RawAuthData
  const rawAdmin = data?.admin || data?.user
  const accessToken = String(data?.accessToken || data?.token || '')
  return {
    accessToken,
    expiresIn: Number(data?.expiresIn || 900),
    admin: mapRawAdmin(rawAdmin) || (accessToken ? decodeJwtAdmin(accessToken) : undefined),
  }
}

function mapRawGetMe(raw: unknown): AuthAdmin {
  const resp = raw as RawResponse
  const data = (resp?.data ? resp.data : resp) as RawAuthData | RawAdminData
  const rawAdmin =
    (data as RawAuthData)?.admin ||
    (data as RawAuthData)?.user ||
    (data as RawAdminData)
  const mapped = mapRawAdmin(rawAdmin)
  if (!mapped) {
    throw new ApiError({
      status: 500,
      code: 'UNKNOWN',
      message: 'Invalid admin data received from server',
    })
  }
  return mapped
}

export const authApi = {
  async login(payload: LoginPayload): Promise<Session> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.LOGIN, payload)
      return mapRawSession(res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async refresh(): Promise<Session> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.REFRESH)
      return mapRawSession(res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async logout(): Promise<void> {
    try {
      await httpClient.post(AUTH_ENDPOINTS.LOGOUT)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getMe(): Promise<AuthAdmin> {
    try {
      const res = await httpClient.get(AUTH_ENDPOINTS.ME)
      return mapRawGetMe(res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async setPassword(payload: SetPasswordPayload): Promise<{ message: string }> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.SET_PASSWORD, payload)
      return { message: (res.data as { message?: string })?.message || 'Password set successfully.' }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.CHANGE_PASSWORD, payload)
      return { message: (res.data as { message?: string })?.message || 'Password changed successfully.' }
    } catch (err) {
      throw toApiError(err)
    }
  },
}
