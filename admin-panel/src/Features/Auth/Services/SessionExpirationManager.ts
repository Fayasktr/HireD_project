import {
  useAuthStore,
  invalidateAuthEpoch,
  isExplicitlyLoggedOut,
} from '@/Features/Auth/Store/AuthStore'
import { queryClient } from '@/App/QueryClient'
import { LOGIN } from '@/Lib/Constants'

export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.'
export const DEFAULT_EXPIRATION_WARNING_DURATION_MS = 2000
export const MIN_EXPIRATION_WARNING_DURATION_MS = 1500
export const MAX_EXPIRATION_WARNING_DURATION_MS = 2500

export interface TriggerExpirationOptions {
  durationMs?: number
  fromPath?: string
  redirectUrl?: string
  onRedirect?: () => void
  message?: string
}

let expirationTimeoutId: ReturnType<typeof setTimeout> | null = null
let isExpirationActive = false
let navigateHandler: ((path: string) => void) | null = null

export function setSessionExpirationNavigateHandler(handler: ((path: string) => void) | null): void {
  navigateHandler = handler
}

export function isSessionExpirationActive(): boolean {
  return isExpirationActive
}

export function cancelSessionExpiration(): void {
  if (expirationTimeoutId) {
    clearTimeout(expirationTimeoutId)
    expirationTimeoutId = null
  }
  isExpirationActive = false
  useAuthStore.getState().setSessionExpiredWarning(false)
}

export function resetSessionExpirationState(): void {
  cancelSessionExpiration()
}

/**
 * Executes the single-flight session-expiration flow:
 * 1. Blocks duplicate triggers from concurrent failing requests
 * 2. Invalidates the auth epoch so in-flight requests cannot re-authenticate
 * 3. Evicts sensitive React Query cache
 * 4. Displays the warning: "Your session has expired. Please sign in again."
 * 5. Keeps warning visible for 2000ms (clamped between 1500ms and 2500ms)
 * 6. Dismisses warning and redirects to /login (preserving return path)
 */
export function triggerSessionExpiration(options?: TriggerExpirationOptions): void {
  // If already expiring or explicitly signed out, do not start competing timers or duplicate warnings
  if (isExpirationActive || isExplicitlyLoggedOut()) {
    return
  }

  isExpirationActive = true

  // Invalidate auth epoch to immediately orphan any in-flight refresh or profile responses
  invalidateAuthEpoch()

  // Prevent further protected operations by setting store to unauthenticated immediately
  useAuthStore.getState().setStatus('unauthenticated')
  useAuthStore.setState({ accessToken: null })
  useAuthStore.getState().setSessionExpired(true)

  // Evict React Query cache to prevent rendering stale protected data
  queryClient.clear()

  // Display the warning message
  useAuthStore.getState().setSessionExpiredWarning(true, options?.message || SESSION_EXPIRED_MESSAGE)

  // Determine clamped duration: default 2000ms, clamped to [1500ms, 2500ms]
  const rawDuration = options?.durationMs ?? DEFAULT_EXPIRATION_WARNING_DURATION_MS
  const duration = Math.min(
    MAX_EXPIRATION_WARNING_DURATION_MS,
    Math.max(MIN_EXPIRATION_WARNING_DURATION_MS, rawDuration)
  )

  const currentPath =
    options?.fromPath ||
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '')

  expirationTimeoutId = setTimeout(() => {
    // Dismiss the warning banner
    useAuthStore.getState().setSessionExpiredWarning(false)

    // Clear client-side persisted token and session data
    useAuthStore.getState().clearSession()
    // Retain sessionExpired = true so LoginPage can render the message
    useAuthStore.getState().setSessionExpired(true)

    isExpirationActive = false
    expirationTimeoutId = null

    if (options?.onRedirect) {
      options.onRedirect()
      return
    }

    const loginTarget =
      currentPath && currentPath !== LOGIN && !currentPath.startsWith(LOGIN)
        ? `${LOGIN}?from=${encodeURIComponent(currentPath)}`
        : LOGIN

    if (navigateHandler) {
      navigateHandler(loginTarget)
      return
    }

    if (typeof window !== 'undefined') {
      try {
        if (window.location.pathname !== LOGIN) {
          window.location.href = loginTarget
        }
      } catch {
        // Fallback in environments where assignment to window.location.href is blocked
      }
    }
  }, duration)
}

