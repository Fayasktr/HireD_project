import { useEffect } from 'react'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import {
  useAuthStore,
  getAuthEpoch,
  isExplicitlyLoggedOut,
  hasActiveSessionIndicator,
} from '@/Features/Auth/Store/AuthStore'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import { LOGIN } from '@/Lib/Constants'

let restorePromise: Promise<void> | null = null

export function shouldAttemptSessionRestore(): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  // If the user has explicitly signed out, do not attempt to restore that session
  if (isExplicitlyLoggedOut()) {
    return false
  }

  // If there is no active session indicator or persisted admin, no session exists to restore
  if (!hasActiveSessionIndicator()) {
    return false
  }

  // If on login page and not authenticated, do not call refresh merely because the page mounted
  const pathname = window.location?.pathname || ''
  const isLoginPage = pathname === LOGIN || pathname.endsWith('/login')
  if (isLoginPage && !hasActiveSessionIndicator()) {
    return false
  }

  return true
}

export function restoreSessionOnce(options?: { force?: boolean }): Promise<void> {
  if (restorePromise) {
    return restorePromise
  }

  if (!options?.force && isExplicitlyLoggedOut()) {
    useAuthStore.getState().setStatus('unauthenticated')
    return Promise.resolve()
  }

  restorePromise = (async () => {
    const startEpoch = getAuthEpoch()
    try {
      const session = await authApi.refresh()
      if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
        return
      }

      let admin = session.admin
      if (!admin) {
        try {
          admin = await authApi.getMe(session.accessToken)
        } catch {
          admin = decodeJwtAdmin(session.accessToken)
        }
      }

      if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
        return
      }

      if (!admin) {
        throw new Error('Unable to resolve admin profile.')
      }

      useAuthStore.getState().setSession({
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        admin,
      })
    } catch {
      if (getAuthEpoch() === startEpoch) {
        useAuthStore.getState().clearSession()
      }
    }
  })()

  return restorePromise
}

export function resetRestorePromise(): void {
  restorePromise = null
}

export function useSessionRestore(): void {
  useEffect(() => {
    if (!shouldAttemptSessionRestore()) {
      useAuthStore.getState().setStatus('unauthenticated')
      return
    }
    restoreSessionOnce()
  }, [])
}
