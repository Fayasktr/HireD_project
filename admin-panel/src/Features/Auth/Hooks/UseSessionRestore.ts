import { useEffect } from 'react'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import {
  useAuthStore,
  getAuthEpoch,
  isExplicitlyLoggedOut,
  hasActiveSessionIndicator,
  getPersistedToken,
  getPersistedAdmin,
  isTokenExpired,
  setActiveRestorePromise,
} from '@/Features/Auth/Store/AuthStore'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import { toApiError } from '@/Lib/Http/Errors'
import { triggerSessionExpiration } from '@/Features/Auth/Services/SessionExpirationManager'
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
    const currentToken = useAuthStore.getState().accessToken
    const persisted = getPersistedToken()
    const candidateToken = currentToken || persisted?.token
    const persistedAdmin =
      useAuthStore.getState().admin ||
      getPersistedAdmin() ||
      (candidateToken ? decodeJwtAdmin(candidateToken) : null)

    // If access token is still valid and renewal is not forced, reuse it without calling refresh!
    if (!options?.force && candidateToken && !isTokenExpired(candidateToken, persisted?.expiresAt)) {
      if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
        return
      }

      if (!currentToken) {
        useAuthStore.getState().setSession({
          accessToken: candidateToken,
          expiresIn: persisted?.expiresAt
            ? Math.max(0, Math.floor((persisted.expiresAt - Date.now()) / 1000))
            : 900,
          admin: persistedAdmin || undefined,
        })
      } else {
        useAuthStore.getState().setStatus('authenticated')
        if (!useAuthStore.getState().admin && persistedAdmin) {
          useAuthStore.getState().setAdmin(persistedAdmin)
        }
      }

      // Synchronize / verify admin identity via /api/v1/admin/auth/me (optional profile sync)
      try {
        const syncedAdmin = await authApi.getMe(candidateToken)
        if (getAuthEpoch() === startEpoch && !isExplicitlyLoggedOut() && syncedAdmin) {
          useAuthStore.getState().setAdmin(syncedAdmin)
        }
      } catch {
        // Fallback gracefully: a failure in /me (e.g. backend missing route middleware
        // or transient network error) must NEVER invalidate a cryptographically valid,
        // unexpired session. The token will authenticate protected domain endpoints.
      }

      return
    }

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
    } catch (err) {
      if (getAuthEpoch() === startEpoch && !isExplicitlyLoggedOut()) {
        // If candidate token is unexpired, keep the session authenticated
        if (candidateToken && !isTokenExpired(candidateToken, persisted?.expiresAt)) {
          useAuthStore.getState().setStatus('authenticated')
          return
        }

        const apiErr = toApiError(err)
        const isDefinitiveFailure =
          apiErr.status === 401 ||
          apiErr.status === 403 ||
          apiErr.code === 'INVALID_REFRESH_TOKEN' ||
          apiErr.code === 'REFRESH_TOKEN_REQUIRED'

        if (isDefinitiveFailure && hasActiveSessionIndicator()) {
          triggerSessionExpiration()
        } else {
          // Only transition to unauthenticated if token was missing or expired and refresh failed
          useAuthStore.getState().setStatus('unauthenticated')
          useAuthStore.setState({ accessToken: null })
        }
      }
    } finally {
      restorePromise = null
      setActiveRestorePromise(null)
    }
  })()

  setActiveRestorePromise(restorePromise)
  return restorePromise
}

export function resetRestorePromise(): void {
  restorePromise = null
  setActiveRestorePromise(null)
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
