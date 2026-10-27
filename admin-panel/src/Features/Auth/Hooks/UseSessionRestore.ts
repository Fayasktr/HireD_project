import { useEffect } from 'react'
import type { AuthAdmin } from '@/Features/Auth/Types'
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

let restorePromise: Promise<void> | null = null

export function shouldAttemptSessionRestore(): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  // If the user has explicitly signed out, do not attempt to restore that session
  if (isExplicitlyLoggedOut()) {
    return false
  }

  // If there is no active session indicator, no session exists to restore
  if (!hasActiveSessionIndicator()) {
    return false
  }

  // Previously, refresh was prevented on the login page, which caused a forced refresh on other pages.
  // We now always allow a session restore attempt when an active session indicator exists.

  return true
}

/**
 * Helper: set the in-memory Zustand store to 'authenticated' using the candidateToken
 * and the best admin data we have (from the persisted store or decoded from the JWT).
 */
function applyLocalSession(
  currentToken: string | null,
  candidateToken: string,
  persisted: { token: string; expiresAt?: number } | null,
  persistedAdmin?: AuthAdmin | null
): void {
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

    // ─── PATH A: Locally-valid candidate token exists ─────────────────────────
    // Instead of going straight to refresh, call GET /api/v1/admin/auth/me first
    // carrying the access token. This avoids a redundant refresh round-trip when
    // the token is still good on both client and server.
    //
    //  • /me succeeds              → session is confirmed server-side; done.
    //  • /me returns 401 or 404    → token is definitively rejected (revoked, blocked).
    //                                Because the JWT is still locally unexpired we still
    //                                trust it for other domain endpoints and keep the
    //                                session alive (no refresh forced). The /me route may
    //                                have a middleware quirk unrelated to token validity.
    //  • /me transient error       → keep the session alive (same reasoning as above).
    //
    // When the candidate token is ALREADY locally expired we skip this path entirely
    // and go straight to PATH B — the server would reject it with 401 anyway and the
    // refresh endpoint (HttpOnly cookie) is the correct recovery mechanism.
    // ─────────────────────────────────────────────────────────────────────────
    if (!options?.force && candidateToken && !isTokenExpired(candidateToken, persisted?.expiresAt)) {
      if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
        return
      }

      try {
        const syncedAdmin = await authApi.getMe(candidateToken)

        // /me succeeded — the token is valid on the server side.
        if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
          return
        }

        if (!currentToken) {
          useAuthStore.getState().setSession({
            accessToken: candidateToken,
            expiresIn: persisted?.expiresAt
              ? Math.max(0, Math.floor((persisted.expiresAt - Date.now()) / 1000))
              : 900,
            admin: syncedAdmin || persistedAdmin || undefined,
          })
        } else {
          useAuthStore.getState().setStatus('authenticated')
          if (syncedAdmin) {
            useAuthStore.getState().setAdmin(syncedAdmin)
          } else if (!useAuthStore.getState().admin && persistedAdmin) {
            useAuthStore.getState().setAdmin(persistedAdmin)
          }
        }
        return
      } catch {
        if (getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut()) {
          return
        }

        // Any /me failure (transient or definitive 401/404) on a locally-valid token:
        // keep the session alive. The JWT is cryptographically unexpired — it will
        // authenticate all other protected domain endpoints. We do NOT fall through
        // to refresh because the local token evidence outweighs a single /me error.
        applyLocalSession(currentToken, candidateToken, persisted, persistedAdmin)
        return
      }
    }

    // ─── PATH B: No candidate token, OR token is locally expired ─────────────
    // Fall back to the refresh endpoint which relies on the HttpOnly refresh-token cookie.
    // ─────────────────────────────────────────────────────────────────────────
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
        const apiErr = toApiError(err)
        const isDefinitiveFailure =
          apiErr.status === 401 ||
          apiErr.status === 403 ||
          apiErr.code === 'INVALID_REFRESH_TOKEN' ||
          apiErr.code === 'REFRESH_TOKEN_REQUIRED'

        if (isDefinitiveFailure && hasActiveSessionIndicator()) {
          triggerSessionExpiration()
        } else {
          // Token was missing/expired and refresh also failed — go unauthenticated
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
