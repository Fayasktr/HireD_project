import { create } from 'zustand'
import type { AuthAdmin, AuthStatus, Session } from '@/Features/Auth/Types'

const ADMIN_STORAGE_KEY = 'hired_admin_user'

function getPersistedAdmin(): AuthAdmin | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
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

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  admin: getPersistedAdmin(),
  status: 'checking',
  sessionExpired: false,
  setSession: (session: Session) => {
    persistAdmin(session.admin ?? null)
    set({
      accessToken: session.accessToken,
      admin: session.admin ?? null,
      status: 'authenticated',
      sessionExpired: false,
    })
  },
  clearSession: () => {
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
