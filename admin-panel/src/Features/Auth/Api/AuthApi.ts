import { httpClient } from '@/Lib/Http/Client'
import { toApiError, ApiError } from '@/Lib/Http/Errors'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import type {
  AuthAdmin,
  LoginPayload,
  Session,
  SetPasswordPayload,
  ChangePasswordPayload,
  ForgotPasswordPayload,
} from '@/Features/Auth/Types'

interface RawAdminData {
  id?: string
  _id?: string
  email?: string
  name?: string
  fullName?: string
  role?: string
  isSuperAdmin?: boolean
  regionIds?: string[]
  regions?: Array<string | { id?: string; name?: string }>
  leadHeadApprovals?: string[]
  canCreateBackdatedTrips?: boolean
  canViewPrices?: boolean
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
    regionIds: Array.isArray(raw.regionIds) ? raw.regionIds : undefined,
    regions: Array.isArray(raw.regions)
      ? raw.regions
          .map((r) => (typeof r === 'string' ? r : r?.name))
          .filter((name): name is string => Boolean(name))
      : undefined,
    leadHeadApprovals: raw.leadHeadApprovals,
    canCreateBackdatedTrips: raw.canCreateBackdatedTrips,
    canViewPrices: typeof raw.canViewPrices === 'boolean' ? raw.canViewPrices : undefined,
  }
}

function mapRawSession(raw: unknown, requireAdmin = false): Session {
  const resp = raw as RawResponse
  if (resp && typeof resp === 'object') {
    if (resp.success === false || resp.status === 'error') {
      const errorObj = (resp as { error?: { message?: string; code?: string } })?.error
      throw new ApiError({
        status: (resp as { statusCode?: number })?.statusCode || 401,
        code: errorObj?.code || 'INVALID_CREDENTIALS',
        message:
          errorObj?.message ||
          (resp as { message?: string })?.message ||
          'Authentication failed: invalid credentials',
      })
    }
  }

  const data = (resp?.data ? resp.data : resp) as RawAuthData
  const rawAdmin = data?.admin || data?.user
  const accessToken = String(data?.accessToken || data?.token || '')

  if (!accessToken) {
    throw new ApiError({
      status: 500,
      code: 'INVALID_AUTH_RESPONSE',
      message: 'Authentication failed: access token is missing in server response',
    })
  }

  const admin = mapRawAdmin(rawAdmin) || decodeJwtAdmin(accessToken)

  if (requireAdmin && (!admin || !admin.id)) {
    throw new ApiError({
      status: 500,
      code: 'INVALID_AUTH_RESPONSE',
      message: 'Authentication failed: admin identity is missing in server response',
    })
  }

  return {
    accessToken,
    expiresIn: Number(data?.expiresIn || 900),
    admin: admin && admin.id ? admin : undefined,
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
  if (!mapped || !mapped.id) {
    throw new ApiError({
      status: 500,
      code: 'INVALID_ADMIN_DATA',
      message: 'Invalid admin data received from server',
    })
  }
  return mapped
}

export const authApi = {
  async login(payload: LoginPayload): Promise<Session> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.LOGIN, payload)
      return mapRawSession(res.data, true)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async refresh(): Promise<Session> {
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.REFRESH)
      return mapRawSession(res.data, false)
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

  async getMe(token?: string): Promise<AuthAdmin> {
    try {
      const config = token
        ? { headers: { Authorization: `Bearer ${token}` } }
        : undefined
      const res = await httpClient.get(AUTH_ENDPOINTS.ME, config)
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

  async forgotPassword(payload: ForgotPasswordPayload | string): Promise<{ message: string }> {
    const body = typeof payload === 'string' ? { email: payload } : payload
    try {
      const res = await httpClient.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, body)
      return {
        message:
          (res.data as { message?: string })?.message ||
          'If an account is associated with this email, password reset instructions have been sent.',
      }
    } catch (err) {
      throw toApiError(err)
    }
  },
}
