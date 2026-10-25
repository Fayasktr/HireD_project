import { create } from 'zustand'
import type { AuthAdmin, AuthStatus, Session } from '@/Features/Auth/Types'
import { getJwtExpiry } from '@/Features/Auth/Utils/Jwt'

export const ADMIN_STORAGE_KEY = 'hired_admin_user'
export const SESSION_ACTIVE_KEY = 'hired_session_active'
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
    } else {
      window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY)
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

export function hasActiveSessionIndicator(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false
  try {
    if (window.localStorage.getItem(EXPLICIT_LOGOUT_KEY) === 'true') {
      return false
    }
    const hasActiveFlag = window.localStorage.getItem(SESSION_ACTIVE_KEY) === 'true'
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
    }
  } catch {
    // Ignore quota errors or restricted contexts
  }
}

function getPersistedAdmin(): AuthAdmin | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    if (isExplicitlyLoggedOut()) return null
    const raw = window.localStorage.getItem(ADMIN_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthAdmin
    if (parsed && parsed.id && parsed.email) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

function persistAdmin(admin: AuthAdmin | null) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (admin) {
      window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(admin))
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
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY)
    if (!token) return null
    const rawExpiry = window.localStorage.getItem(TOKEN_EXPIRY_KEY)
    const expiresAt = rawExpiry ? Number(rawExpiry) : undefined
    return { token, expiresAt }
  } catch {
    return null
  }
}

export function isTokenExpired(token: string, expiresAt?: number): boolean {
  if (!token) return true
  if (typeof expiresAt === 'number' && !isNaN(expiresAt)) {
    if (Date.now() >= expiresAt - 5000) {
      return true
    }
  }
  const jwtExp = getJwtExpiry(token)
  if (typeof jwtExp === 'number') {
    if (Date.now() >= jwtExp * 1000 - 5000) {
      return true
    }
  }
  return false
}

export interface AuthState {
  accessToken: string | null
  admin: AuthAdmin | null
  status: AuthStatus
  sessionExpired: boolean
  setSession: (session: Session) => void
  setAdmin: (admin: AuthAdmin | null) => void
  clearSession: () => void
  setStatus: (status: AuthStatus) => void
  setSessionExpired: (expired: boolean) => void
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
  if (isExplicitlyLoggedOut() || !hasActiveSessionIndicator()) {
    return 'unauthenticated'
  }
  const persisted = getPersistedToken()
  const persistedAdmin = getPersistedAdmin()
  if (persisted?.token && persistedAdmin && !isTokenExpired(persisted.token, persisted.expiresAt)) {
    return 'authenticated'
  }
  return 'checking'
}

export function getInitialAccessToken(): string | null {
  if (isExplicitlyLoggedOut() || !hasActiveSessionIndicator()) {
    return null
  }
  const persisted = getPersistedToken()
  if (persisted?.token && !isTokenExpired(persisted.token, persisted.expiresAt)) {
    return persisted.token
  }
  return null
}

export function rehydrateAuthStore(): void {
  useAuthStore.setState({
    accessToken: getInitialAccessToken(),
    admin: getPersistedAdmin(),
    status: getInitialAuthStatus(),
  })
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: getInitialAccessToken(),
  admin: getPersistedAdmin(),
  status: getInitialAuthStatus(),
  sessionExpired: false,
  setSession: (session: Session) => {
    setSessionActive(true)
    persistAdmin(session.admin ?? null)
    persistToken(session.accessToken, session.expiresIn)
    set({
      accessToken: session.accessToken,
      admin: session.admin ?? null,
      status: 'authenticated',
      sessionExpired: false,
    })
  },
  setAdmin: (admin: AuthAdmin | null) => {
    persistAdmin(admin)
    set({ admin })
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
}))

export const selectAccessToken = (state: AuthState) => state.accessToken
export const selectAdmin = (state: AuthState) => state.admin
export const selectAuthStatus = (state: AuthState) => state.status
export const selectIsAuthenticated = (state: AuthState) =>
  state.status === 'authenticated' && Boolean(state.accessToken) && Boolean(state.admin)
export const selectSessionExpired = (state: AuthState) => state.sessionExpired

export function useIsSuperAdmin(): boolean {
  return useAuthStore((state) => Boolean(state.admin?.isSuperAdmin))
}
