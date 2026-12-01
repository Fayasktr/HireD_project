import { create } from 'zustand'
import type { AuthAdmin, AuthStatus, Session } from '@/Features/Auth/Types'
import { getJwtExpiry, decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'

export const ADMIN_STORAGE_KEY = 'hired_admin_user'
export const SESSION_ACTIVE_KEY = '__hired_mock_session_active'
export const EXPLICIT_LOGOUT_KEY = 'hired_explicit_logout'

export function isExplicitlyLoggedOut(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false
  try {
    return window.localStorage.getItem(EXPLICIT_LOGOUT_KEY) === 'true'
  } catch {
    return false
  }
}

export function setExplicitLogout(loggedOut: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (loggedOut) {
      window.localStorage.setItem(EXPLICIT_LOGOUT_KEY, 'true')
      window.localStorage.removeItem(SESSION_ACTIVE_KEY)
      window.localStorage.removeItem('hired_session_active')
    } else {
      window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY)
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

export function hasActiveSessionIndicator(): boolean {
  if (isExplicitlyLoggedOut()) {
    return false
  }
  try {
    if (useAuthStore.getState().status === 'authenticated' || Boolean(useAuthStore.getState().accessToken)) {
      return true
    }
  } catch {
    // In environments where Zustand store isn't initialized yet
  }
  if (typeof window === 'undefined' || !window.localStorage) return false
  try {
    const hasActiveFlag =
      window.localStorage.getItem(SESSION_ACTIVE_KEY) === 'true' ||
      window.localStorage.getItem('hired_session_active') === 'true'
    const hasAdmin = Boolean(window.localStorage.getItem(ADMIN_STORAGE_KEY))
    const hasToken = Boolean(window.localStorage.getItem(ACCESS_TOKEN_KEY))
    return hasActiveFlag || hasAdmin || hasToken
  } catch {
    return false
  }
}

export function setSessionActive(active: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (active) {
      window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
      window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY)
    } else {
      window.localStorage.removeItem(SESSION_ACTIVE_KEY)
      window.localStorage.removeItem('hired_session_active')
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

export function extractMinimalAdmin(admin: AuthAdmin | null | undefined): AuthAdmin | null {
  if (!admin || (!admin.id && !admin.email)) return null
  return {
    id: String(admin.id || ''),
    email: String(admin.email || ''),
    name: String(admin.name || ''),
    role: admin.role,
    isSuperAdmin: Boolean(admin.isSuperAdmin),
    regions: admin.regions,
    regionIds: admin.regionIds,
    canViewPrices: Boolean(admin.canViewPrices),
    leadHeadApprovals: admin.leadHeadApprovals,
  }
}

export function getPersistedAdmin(): AuthAdmin | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    if (isExplicitlyLoggedOut()) return null
    const raw =
      window.localStorage.getItem(ADMIN_STORAGE_KEY) ||
      window.localStorage.getItem('admin') ||
      window.localStorage.getItem('user')
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthAdmin
    if (parsed && (parsed.id || parsed.email)) {
      return extractMinimalAdmin(parsed)
    }
    return null
  } catch {
    return null
  }
}

export function persistAdmin(admin: AuthAdmin | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const minimal = extractMinimalAdmin(admin)
    if (minimal) {
      window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(minimal))
    } else {
      window.localStorage.removeItem(ADMIN_STORAGE_KEY)
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

export const ACCESS_TOKEN_KEY = 'hired_access_token'
export const TOKEN_EXPIRY_KEY = 'hired_token_expiry'

export function persistToken(token: string | null, expiresIn?: number): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (token) {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, token)
      if (typeof expiresIn === 'number' && expiresIn > 0) {
        const expiresAt = Date.now() + expiresIn * 1000
        window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(expiresAt))
      } else {
        const jwtExp = getJwtExpiry(token)
        if (jwtExp) {
          window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(jwtExp * 1000))
        } else {
          window.localStorage.removeItem(TOKEN_EXPIRY_KEY)
        }
      }
    } else {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY)
      window.localStorage.removeItem(TOKEN_EXPIRY_KEY)
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

export function getPersistedToken(): { token: string; expiresAt?: number } | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    if (isExplicitlyLoggedOut()) return null
    const token =
      window.localStorage.getItem(ACCESS_TOKEN_KEY) ||
      window.localStorage.getItem('accessToken') ||
      window.localStorage.getItem('access_token') ||
      window.localStorage.getItem('token')
    if (!token) return null
    const rawExpiry =
      window.localStorage.getItem(TOKEN_EXPIRY_KEY) ||
      window.localStorage.getItem('token_expiry') ||
      window.localStorage.getItem('expiresAt')
    const expiresAt = rawExpiry ? Number(rawExpiry) : undefined
    return { token, expiresAt }
  } catch {
    return null
  }
}

export function isTokenExpired(token: string, expiresAt?: number): boolean {
  if (!token) return true

  // When a computed expiresAt (from the backend's `expiresIn` response) is available
  if (typeof expiresAt === 'number' && !isNaN(expiresAt) && expiresAt > 0) {
    if (Date.now() < expiresAt) {
      return false
    }
    // If expiresAt has elapsed according to client clock, also check the JWT's exp claim
    // to protect against client/server clock skew
    const jwtExp = getJwtExpiry(token)
    if (typeof jwtExp === 'number' && jwtExp > 0) {
      return Date.now() >= jwtExp * 1000
    }
    return true
  }

  // Fallback: no stored expiresAt — inspect the JWT directly.
  const jwtExp = getJwtExpiry(token)
  if (typeof jwtExp === 'number' && jwtExp > 0) {
    return Date.now() >= jwtExp * 1000
  }

  return false
}

export interface AuthState {
  accessToken: string | null
  admin: AuthAdmin | null
  status: AuthStatus
  sessionExpired: boolean
  sessionExpiredWarning: boolean
  expirationWarningMessage: string | null
  setSession: (session: Session) => void
  setAdmin: (admin: AuthAdmin | null) => void
  clearSession: () => void
  setStatus: (status: AuthStatus) => void
  setSessionExpired: (expired: boolean) => void
  setSessionExpiredWarning: (warning: boolean, message?: string | null) => void
}

let authEpoch = 0
let activeRestorePromise: Promise<void> | null = null

export function getAuthEpoch(): number {
  return authEpoch
}

export function invalidateAuthEpoch(): void {
  authEpoch++
}

export function setActiveRestorePromise(promise: Promise<void> | null): void {
  activeRestorePromise = promise
}

export function getActiveRestorePromise(): Promise<void> | null {
  return activeRestorePromise
}

export function getInitialAuthStatus(): AuthStatus {
  if (isExplicitlyLoggedOut()) {
    return 'unauthenticated'
  }
  const persisted = getPersistedToken()
  if (persisted?.token) {
    return 'checking'
  }
  if (hasActiveSessionIndicator()) {
    return 'checking'
  }
  return 'unauthenticated'
}

export function getInitialAccessToken(): string | null {
  if (isExplicitlyLoggedOut()) {
    return null
  }
  const persisted = getPersistedToken()
  if (persisted?.token) {
    return persisted.token
  }
  return null
}

export function rehydrateAuthStore(): void {
  const token = getInitialAccessToken()
  const admin = getPersistedAdmin() || (token ? decodeJwtAdmin(token) ?? null : null)
  useAuthStore.setState({
    accessToken: token,
    admin: extractMinimalAdmin(admin),
    status: getInitialAuthStatus(),
  })
}

export const useAuthStore = create<AuthState>((set) => {
  const initialToken = getInitialAccessToken()
  const initialAdmin =
    getPersistedAdmin() || (initialToken ? decodeJwtAdmin(initialToken) ?? null : null)
  const initialStatus = getInitialAuthStatus()

  return {
    accessToken: initialToken,
    admin: extractMinimalAdmin(initialAdmin),
    status: initialStatus,
    sessionExpired: false,
    sessionExpiredWarning: false,
    expirationWarningMessage: null,
    setSession: (session: Session) => {
      const minimalAdmin = extractMinimalAdmin(session.admin)
      persistToken(session.accessToken, session.expiresIn)
      persistAdmin(minimalAdmin)
      setSessionActive(true)
      set({
        accessToken: session.accessToken,
        admin: minimalAdmin,
        status: 'authenticated',
        sessionExpired: false,
        sessionExpiredWarning: false,
        expirationWarningMessage: null,
      })
    },
    setAdmin: (admin: AuthAdmin | null) => {
      const minimalAdmin = extractMinimalAdmin(admin)
      persistAdmin(minimalAdmin)
      set({ admin: minimalAdmin })
    },
    clearSession: () => {
      invalidateAuthEpoch()
      setSessionActive(false)
      persistAdmin(null)
      persistToken(null)
      set({
        accessToken: null,
        admin: null,
        status: 'unauthenticated',
        sessionExpiredWarning: false,
        expirationWarningMessage: null,
      })
    },
    setStatus: (status: AuthStatus) =>
      set({
        status,
      }),
    setSessionExpired: (sessionExpired: boolean) =>
      set({
        sessionExpired,
      }),
    setSessionExpiredWarning: (sessionExpiredWarning: boolean, message?: string | null) =>
      set({
        sessionExpiredWarning,
        expirationWarningMessage: sessionExpiredWarning ? message ?? null : null,
      }),
  }
})

export const selectAccessToken = (state: AuthState) => state.accessToken
export const selectAdmin = (state: AuthState) => state.admin
export const selectAuthStatus = (state: AuthState) => state.status
export const selectIsAuthenticated = (state: AuthState) =>
  state.status === 'authenticated' && Boolean(state.accessToken) && Boolean(state.admin)
export const selectSessionExpired = (state: AuthState) => state.sessionExpired
export const selectSessionExpiredWarning = (state: AuthState) => state.sessionExpiredWarning
export const selectExpirationWarningMessage = (state: AuthState) => state.expirationWarningMessage

export function useIsSuperAdmin(): boolean {
  return useAuthStore((state) => Boolean(state.admin?.isSuperAdmin))
}
