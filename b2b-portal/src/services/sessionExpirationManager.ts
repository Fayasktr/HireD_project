import { useAuthStore, invalidateAuthEpoch } from '../store/useAuthStore';
import { isExplicitlyLoggedOut, tokenStorage } from './tokenStorage';
import type { QueryClient } from '@tanstack/react-query';

export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';
export const DEFAULT_EXPIRATION_WARNING_DURATION_MS = 2000;
export const MIN_EXPIRATION_WARNING_DURATION_MS = 1500;
export const MAX_EXPIRATION_WARNING_DURATION_MS = 2500;

export const LOGIN_ROUTE = '/';

export interface TriggerExpirationOptions {
  durationMs?: number;
  fromPath?: string;
  redirectUrl?: string;
  onRedirect?: () => void;
}

let expirationTimeoutId: ReturnType<typeof setTimeout> | null = null;
let isExpirationActive = false;
let navigateHandler: ((path: string) => void) | null = null;
let registeredQueryClient: QueryClient | null = null;

export function registerQueryClient(client: QueryClient | null): void {
  registeredQueryClient = client;
}

export function getRegisteredQueryClient(): QueryClient | null {
  return registeredQueryClient;
}

export function setSessionExpirationNavigateHandler(handler: ((path: string) => void) | null): void {
  navigateHandler = handler;
}

export function getSessionExpirationNavigateHandler(): ((path: string) => void) | null {
  return navigateHandler;
}

export function isSessionExpirationActive(): boolean {
  return isExpirationActive;
}

export function cancelSessionExpiration(): void {
  if (expirationTimeoutId) {
    clearTimeout(expirationTimeoutId);
    expirationTimeoutId = null;
  }
  isExpirationActive = false;
  try {
    useAuthStore.getState().setSessionExpiredWarning(false);
  } catch {
    // Ignore if store uninitialized
  }
}

export function resetSessionExpirationState(): void {
  cancelSessionExpiration();
}

/**
 * Executes the single-flight session-expiration flow:
 * 1. Blocks duplicate triggers from concurrent failing requests
 * 2. Invalidates the auth epoch so in-flight requests cannot re-authenticate
 * 3. Evicts sensitive TanStack Query cache
 * 4. Displays the warning banner: "Your session has expired. Please sign in again."
 * 5. Keeps warning visible for 2000ms (clamped between 1500ms and 2500ms)
 * 6. Dismisses warning, purges client credentials, and redirects to login preserving ?from=...
 */
export function triggerSessionExpiration(options?: TriggerExpirationOptions): void {
  if (isExpirationActive || isExplicitlyLoggedOut()) {
    return;
  }

  isExpirationActive = true;

  // Invalidate auth epoch to immediately reject in-flight refresh or profile responses
  invalidateAuthEpoch();

  // Prevent further protected operations by setting store to unauthenticated immediately
  try {
    useAuthStore.getState().setStatus('unauthenticated');
    useAuthStore.setState({ accessToken: null });
    useAuthStore.getState().setSessionExpired(true);
  } catch (err) {
    console.error('[SessionExpirationManager] Store update error:', err);
  }

  // Evict React Query cache to prevent rendering stale company data
  if (registeredQueryClient) {
    try {
      registeredQueryClient.clear();
    } catch (err) {
      console.warn('[SessionExpirationManager] Error clearing query client cache:', err);
    }
  }

  // Display the warning message banner
  try {
    useAuthStore.getState().setSessionExpiredWarning(true, SESSION_EXPIRED_MESSAGE);
  } catch {
    // Ignore
  }

  const rawDuration = options?.durationMs ?? DEFAULT_EXPIRATION_WARNING_DURATION_MS;
  const duration = Math.min(
    MAX_EXPIRATION_WARNING_DURATION_MS,
    Math.max(MIN_EXPIRATION_WARNING_DURATION_MS, rawDuration)
  );

  const currentPath =
    options?.fromPath ||
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '');

  expirationTimeoutId = setTimeout(() => {
    // Dismiss the warning banner
    try {
      useAuthStore.getState().setSessionExpiredWarning(false);
      // Clear client-side persisted token and session data
      useAuthStore.getState().clearSession();
      // Retain sessionExpired = true so LoginForm can render the message
      useAuthStore.getState().setSessionExpired(true);
    } catch {
      tokenStorage.clearAll();
    }

    isExpirationActive = false;
    expirationTimeoutId = null;

    if (options?.onRedirect) {
      options.onRedirect();
      return;
    }

    const isLogin =
      !currentPath ||
      currentPath === '/' ||
      currentPath === LOGIN_ROUTE ||
      currentPath.startsWith('/login');

    const loginTarget = !isLogin
      ? `${LOGIN_ROUTE}?from=${encodeURIComponent(currentPath)}`
      : LOGIN_ROUTE;

    if (navigateHandler) {
      navigateHandler(loginTarget);
      return;
    }

    if (typeof window !== 'undefined') {
      try {
        if (window.location.pathname !== LOGIN_ROUTE && window.location.pathname !== '/') {
          window.location.href = loginTarget;
        }
      } catch {
        // Restricted environment
      }
    }
  }, duration);
}

