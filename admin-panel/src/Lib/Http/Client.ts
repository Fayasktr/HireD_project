import axios, { type InternalAxiosRequestConfig } from 'axios'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { queryClient } from '@/App/QueryClient'
import { LOGIN } from '@/Lib/Constants'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import type { AuthAdmin } from '@/Features/Auth/Types'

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
  const res = await httpClient.post(AUTH_ENDPOINTS.REFRESH)
  const data = res.data?.data || res.data
  const accessToken = String(data?.accessToken || data?.token || '')
  const expiresIn = Number(data?.expiresIn || 900)
  let adminData = data?.admin || data?.user

  if (!adminData) {
    const decoded = decodeJwtAdmin(accessToken)
    if (decoded) {
      adminData = decoded
    } else {
      try {
        const meRes = await httpClient.get(AUTH_ENDPOINTS.ME, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          _retry: true,
        } as unknown as InternalAxiosRequestConfig)
        const meData = meRes.data?.data || meRes.data
        adminData = meData?.admin || meData?.user || meData
      } catch {
        // Fallback gracefully if /me endpoint is not mounted or fails
      }
    }
  }

  const admin: AuthAdmin = {
    id: String(adminData?.id || adminData?._id || ''),
    email: String(adminData?.email || ''),
    name: String(adminData?.name || adminData?.fullName || adminData?.email || ''),
    isSuperAdmin: Boolean(
      adminData?.isSuperAdmin ||
        adminData?.role === 'super_admin' ||
        adminData?.role === 'superadmin'
    ),
    role: adminData?.role,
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
      useAuthStore.getState().clearSession()
      useAuthStore.getState().setSessionExpired(true)
      queryClient.clear()
      if (typeof window !== 'undefined' && window.location.pathname !== LOGIN) {
        window.location.href = LOGIN
      }
      throw err
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

httpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (config.url?.includes(AUTH_ENDPOINTS.REFRESH)) {
    if (config.headers) {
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

  const token = useAuthStore.getState().accessToken
  if (token && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetryConfig | undefined
    const url = originalRequest?.url || ''
    const isAuthEndpoint =
      url.includes(AUTH_ENDPOINTS.LOGIN) ||
      url.includes(AUTH_ENDPOINTS.REFRESH) ||
      url.includes(AUTH_ENDPOINTS.LOGOUT)

    if (
      error.response?.status === 401 &&
      !isAuthEndpoint &&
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
