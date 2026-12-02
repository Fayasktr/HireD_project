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
  extractMinimalAdmin,
  setActiveRestorePromise,
} from '@/Features/Auth/Store/AuthStore'
import { decodeJwtAdmin } from '@/Features/Auth/Utils/Jwt'
import { API_ERROR_CODES, HTTP_STATUS } from '@/Lib/Constants'
import { toApiError } from '@/Lib/Http/Errors'
import { AUTH_STATUS } from '../Constants/AuthConstants'
import { executeSilentRefresh } from '@/Lib/Http/Client'
import { triggerSessionExpiration } from '@/Features/Auth/Services/SessionExpirationManager'

let restorePromise: Promise<void> | null = null

export function shouldAttemptSessionRestore(): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  // If the user has explicitly signed out, do not attempt to restore that session
  if (isExplicitlyLoggedOut()) {
    return false
  }

  // If there is no active session indicator and no candidate token, no session exists to restore
  if (!hasActiveSessionIndicator() && !getPersistedToken()?.token) {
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

    const isStale = () => getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()

    // ─── STEP 1: If a non-expired candidate token exists, validate via GET /api/v1/admin/auth/me ─────────
    if (candidateToken && !isTokenExpired(candidateToken, persisted?.expiresAt)) {
      if (isStale()) return

      try {
        const syncedAdmin = await authApi.getMe(candidateToken)
        if (isStale()) return

        // /me succeeded — the token is valid on the server side.
        const minimalAdmin = extractMinimalAdmin(syncedAdmin) || persistedAdmin
        useAuthStore.getState().setSession({
          accessToken: candidateToken,
          expiresIn: persisted?.expiresAt
            ? Math.max(0, Math.floor((persisted.expiresAt - Date.now()) / 1000))
            : 900,
          admin: minimalAdmin || undefined,
        })
        return
      } catch (err) {
        if (isStale()) return

        const apiErr = toApiError(err)
        // If /me returned 401: access token is expired or rejected by server.
        // Fall through to Step 2 (refresh via HttpOnly cookie).
        if (apiErr.status !== HTTP_STATUS.UNAUTHORIZED) {
          // Network errors or 5xx temporary server errors:
          // Do not treat as definitive logout; do not trigger session expiration.
          if (apiErr.code === API_ERROR_CODES.NETWORK_ERROR || (apiErr.status && apiErr.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR)) {
            useAuthStore.getState().setStatus(AUTH_STATUS.UNAUTHENTICATED)
            return
          }
          if (apiErr.status === HTTP_STATUS.FORBIDDEN) {
            // 403 Forbidden: follow authorization semantics, do not loop
            useAuthStore.getState().setStatus(AUTH_STATUS.UNAUTHENTICATED)
            return
          }
        }
      }
    }

    // ─── STEP 2: Fall back to refresh endpoint via executeSilentRefresh ───────
    // This uses the browser's HttpOnly cookie, coordinates across concurrent requests,
    // verifies the new access token through /me, and updates store + localStorage.
    try {
      const newAccessToken = await executeSilentRefresh()
      if (isStale()) return

      // If executeSilentRefresh already set session to authenticated, we're done.
      // Otherwise, confirm verification through /me
      if (useAuthStore.getState().status !== 'authenticated') {
        const syncedAdmin = await authApi.getMe(newAccessToken)
        if (isStale()) return

        useAuthStore.getState().setSession({
          accessToken: newAccessToken,
          expiresIn: 900,
          admin: extractMinimalAdmin(syncedAdmin) || undefined,
        })
      }
    } catch (err) {
      if (getAuthEpoch() === startEpoch && !isExplicitlyLoggedOut()) {
        const apiErr = toApiError(err)
        const isDefinitiveFailure =
          apiErr.status === HTTP_STATUS.UNAUTHORIZED ||
          apiErr.status === HTTP_STATUS.FORBIDDEN ||
          apiErr.code === API_ERROR_CODES.INVALID_REFRESH_TOKEN ||
          apiErr.code === API_ERROR_CODES.REFRESH_TOKEN_REQUIRED

        if (isDefinitiveFailure && (hasActiveSessionIndicator() || Boolean(persisted?.token))) {
          triggerSessionExpiration()
        } else {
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
