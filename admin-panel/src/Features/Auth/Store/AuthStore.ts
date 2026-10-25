import { create } from 'zustand'
import type { AuthAdmin, AuthStatus, Session } from '@/Features/Auth/Types'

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
    return hasActiveFlag || hasAdmin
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

export interface AuthState {
  accessToken: string | null
  admin: AuthAdmin | null
  status: AuthStatus
  sessionExpired: boolean
  setSession: (session: Session) => void
  clearSession: () => void
  setStatus: (status: AuthStatus) => void
  setSessionExpired: (expired: boolean) => void
}

let authEpoch = 0

export function getAuthEpoch(): number {
  return authEpoch
}

export function invalidateAuthEpoch(): void {
  authEpoch++
}

export function getInitialAuthStatus(): AuthStatus {
  if (isExplicitlyLoggedOut() || !hasActiveSessionIndicator()) {
    return 'unauthenticated'
  }
  return 'checking'
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  admin: getPersistedAdmin(),
  status: getInitialAuthStatus(),
  sessionExpired: false,
  setSession: (session: Session) => {
    setSessionActive(true)
    persistAdmin(session.admin ?? null)
    set({
      accessToken: session.accessToken,
      admin: session.admin ?? null,
      status: 'authenticated',
      sessionExpired: false,
    })
  },
  clearSession: () => {
    invalidateAuthEpoch()
    setSessionActive(false)
    persistAdmin(null)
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
