import axios, { type InternalAxiosRequestConfig } from 'axios'
import { API_ERROR_CODES, HTTP_STATUS } from '@/Lib/Constants'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import {
  useAuthStore,
  getAuthEpoch,
  isExplicitlyLoggedOut,
  getActiveRestorePromise,
} from '@/Features/Auth/Store/AuthStore'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import type { AuthAdmin } from '@/Features/Auth/Types'
import { triggerSessionExpiration } from '@/Features/Auth/Services/SessionExpirationManager'

export const httpClient = axios.create({
  baseURL:
    import.meta.env.MODE === 'test'
      ? ''
      : (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, ''),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
  timeout: 15000,
})

let refreshPromise: Promise<string> | null = null

async function doSilentRefresh(): Promise<string> {
  const currentEpoch = getAuthEpoch()
  if (isExplicitlyLoggedOut()) {
    throw new Error('Session invalidated by explicit logout')
  }
  const res = await httpClient.post(AUTH_ENDPOINTS.REFRESH)

  if (getAuthEpoch() !== currentEpoch || isExplicitlyLoggedOut()) {
    throw new Error('Session invalidated by logout during refresh')
  }

  const data = res.data?.data || res.data
  const accessToken = String(data?.accessToken || data?.token || '')
  if (!accessToken) {
    throw new Error('Refresh response missing access token')
  }

  const expiresIn = Number(data?.expiresIn || 900)
  let adminData = data?.admin || data?.user

  if (!adminData) {
    try {
      const meRes = await httpClient.get(AUTH_ENDPOINTS.ME, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        _retry: true,
      } as unknown as InternalAxiosRequestConfig)
      const meData = meRes.data?.data || meRes.data
      adminData = meData?.admin || meData?.user || meData
    } catch (meErr) {
      if (axios.isAxiosError(meErr) && meErr.response?.status === HTTP_STATUS.UNAUTHORIZED) {
        // Subsequent /me returned 401: clear the unusable session and require sign-in
        throw meErr
      }
      // If /me endpoint is not available or returns transient issue, fallback to JWT or existing store admin
      adminData = decodeJwtAdmin(accessToken) || useAuthStore.getState().admin
    }
  }

  const existingAdmin = useAuthStore.getState().admin
  const jwtAdmin = decodeJwtAdmin(accessToken)
  const role = adminData?.role || jwtAdmin?.role || existingAdmin?.role
  const admin: AuthAdmin = {
    id: String(adminData?.id || adminData?._id || jwtAdmin?.id || existingAdmin?.id || ''),
    email: String(adminData?.email || jwtAdmin?.email || existingAdmin?.email || ''),
    name: String(adminData?.name || adminData?.fullName || existingAdmin?.name || adminData?.email || ''),
    isSuperAdmin: Boolean(
      adminData?.isSuperAdmin ??
        (role === 'SUPER_ADMIN' ||
          role === 'super_admin' ||
          role === 'superadmin' ||
          jwtAdmin?.isSuperAdmin ||
          existingAdmin?.isSuperAdmin)
    ),
    role,
    regionIds: Array.isArray(adminData?.regionIds)
      ? adminData.regionIds
      : jwtAdmin?.regionIds ?? existingAdmin?.regionIds,
    regions: Array.isArray(adminData?.regions)
      ? adminData.regions
      : jwtAdmin?.regions ?? existingAdmin?.regions,
    canViewPrices:
      typeof adminData?.canViewPrices === 'boolean'
        ? adminData.canViewPrices
        : jwtAdmin?.canViewPrices ?? existingAdmin?.canViewPrices,
  }

  if (getAuthEpoch() !== currentEpoch) {
    throw new Error('Session invalidated by logout during refresh')
  }

  useAuthStore.getState().setSession({
    accessToken,
    expiresIn,
    admin,
  })

  return accessToken
}

async function performRefreshWithLock(): Promise<string> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks?.request) {
    return navigator.locks.request('hired_auth_refresh_lock', async () => {
      return doSilentRefresh()
    })
  }
  return doSilentRefresh()
}

export async function executeSilentRefresh(): Promise<string> {
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    try {
      return await performRefreshWithLock()
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      const errorCode = axios.isAxiosError(err)
        ? err.response?.data?.error?.code || err.response?.data?.code
        : undefined
      const isDefinitiveAuthFailure =
        status === HTTP_STATUS.UNAUTHORIZED ||
        status === HTTP_STATUS.FORBIDDEN ||
        Boolean(errorCode && NON_REFRESHABLE_CODES.has(String(errorCode)))

      if (isDefinitiveAuthFailure) {
        triggerSessionExpiration()
      }
      throw err
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

httpClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const url = config.url || ''
  if (isAuthEndpoint(url)) {
    if (url.includes(AUTH_ENDPOINTS.REFRESH) && config.headers) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Authorization')
        config.headers.delete('authorization')
      } else {
        delete config.headers.Authorization
        delete config.headers.authorization
      }
    }
    return config
  }

  // Prevent protected requests from being sent with a missing or stale token during initialization
  const authStatus = useAuthStore.getState().status
  const hasAuthHeader = Boolean(
    config.headers?.Authorization || config.headers?.authorization
  )
  const isMeEndpoint = Boolean(url.includes(AUTH_ENDPOINTS.ME) || url.includes('/admin/auth/me'))

  if (authStatus === 'checking' && !isExplicitlyLoggedOut() && !hasAuthHeader && !isMeEndpoint) {
    const activeRestore = getActiveRestorePromise()
    if (activeRestore) {
      try {
        await activeRestore
      } catch {
        // Handled downstream by caller / response interceptor
      }
    }
  }

  const token = useAuthStore.getState().accessToken
  if (token && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

function isAuthEndpoint(url: string): boolean {
  if (!url) return false
  return (
    url.includes(AUTH_ENDPOINTS.LOGIN) ||
    url.includes(AUTH_ENDPOINTS.REFRESH) ||
    url.includes(AUTH_ENDPOINTS.LOGOUT) ||
    url.includes(AUTH_ENDPOINTS.SET_PASSWORD) ||
    url.includes('/admin/auth/login') ||
    url.includes('/admin/auth/refresh') ||
    url.includes('/admin/auth/logout') ||
    url.includes('/auth/admin/login') ||
    url.includes('/auth/login') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  )
}

const NON_REFRESHABLE_CODES = new Set([
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'ACCOUNT_INACTIVE',
  'ACCOUNT_SUSPENDED',
  'REFRESH_TOKEN_REQUIRED',
  'INVALID_REFRESH_TOKEN',
])

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetryConfig | undefined
    const url = originalRequest?.url || ''
    const isAuth = isAuthEndpoint(url)
    const isMe = Boolean(
      url.includes(AUTH_ENDPOINTS.ME) ||
      url.includes('/admin/auth/me') ||
      url.includes('/admin/me') ||
      url.includes('/auth/me')
    )
    const errorCode = error.response?.data?.error?.code || error.response?.data?.code
    const isNonRefreshable = Boolean(errorCode && NON_REFRESHABLE_CODES.has(String(errorCode)))
    const status = error.response?.status
    const isSuspended = errorCode === API_ERROR_CODES.ACCOUNT_SUSPENDED

    if (
      (status === HTTP_STATUS.FORBIDDEN || status === HTTP_STATUS.UNAUTHORIZED) &&
      isSuspended &&
      !isAuth &&
      !isExplicitlyLoggedOut()
    ) {
      const errorObj = error.response?.data?.error || error.response?.data
      const reason = errorObj?.details?.reason || errorObj?.reason || errorObj?.message
      const reasonText =
        typeof reason === 'string' && reason.trim()
          ? ` due to ${reason.trim().replace(/\.+$/, '')}`
          : ''
      const suspensionMsg = `Your account has been suspended by admin${reasonText} - contact HireD admin to proceed furthur.`

      triggerSessionExpiration({ message: suspensionMsg })
      return Promise.reject(error)
    }

    if (
      error.response?.status === HTTP_STATUS.UNAUTHORIZED &&
      !isAuth &&
      !isMe &&
      isNonRefreshable &&
      !isExplicitlyLoggedOut()
    ) {
      triggerSessionExpiration()
      return Promise.reject(error)
    }

    if (
      error.response?.status === HTTP_STATUS.UNAUTHORIZED &&
      !isAuth &&
      !isMe &&
      !isNonRefreshable &&
      !isExplicitlyLoggedOut() &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true

      const currentToken = useAuthStore.getState().accessToken
      const authHeader = String(
        originalRequest.headers?.Authorization || originalRequest.headers?.authorization || ''
      )
      const sentToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader

      // If auth store already has a newer token from a sibling refresh, retry immediately without another refresh call
      if (currentToken && currentToken !== sentToken) {
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${currentToken}`
        }
        return httpClient(originalRequest)
      }

      try {
        const newAccessToken = await executeSilentRefresh()
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
        }
        return httpClient(originalRequest)
      } catch (refreshError) {
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)
