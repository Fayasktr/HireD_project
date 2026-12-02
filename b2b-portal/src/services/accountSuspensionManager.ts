import { API_ERROR_CODES } from '../constants/errorCodes';
import { HTTP_STATUS } from '../constants/httpStatus';
import { useAuthStore, invalidateAuthEpoch } from '../store/useAuthStore';
import { tokenStorage, isExplicitlyLoggedOut } from './tokenStorage';
import {
  getRegisteredQueryClient,
  getSessionExpirationNavigateHandler,
  LOGIN_ROUTE,
} from './sessionExpirationManager';
import { toast } from '../store/useToastStore';

export interface TriggerSuspensionOptions {
  reason?: string;
  durationMs?: number;
  immediateRedirect?: boolean;
}

let suspensionTimeoutId: ReturnType<typeof setTimeout> | null = null;
let isSuspensionInProgress = false;

/**
 * Builds the exact user-specified account suspension warning string.
 * Format:
 * "Your account has been suspended by admin due to <reason> - contact HireD admin to proceed furthur."
 */
export function buildSuspensionWarningMessage(reason?: string | null): string {
  const cleanReason = reason?.trim();
  if (cleanReason) {
    const sanitizedReason = cleanReason.replace(/\.+$/, '');
    return `Your account has been suspended by admin due to ${sanitizedReason} - contact HireD admin to proceed furthur.`;
  }
  return 'Your account has been suspended by admin - contact HireD admin to proceed furthur.';
}

/**
 * Safely extracts the suspension reason from any backend error payload.
 * Supports standard format:
 * { error: { code: 'ACCOUNT_SUSPENDED', details: { reason: 'invalid payment details' } } }
 */
export function extractSuspensionReason(errorData: unknown): string | undefined {
  if (!errorData || typeof errorData !== 'object') {
    return undefined;
  }

  const data = errorData as Record<string, unknown>;
  const errorObj =
    data.error && typeof data.error === 'object'
      ? (data.error as Record<string, unknown>)
      : data;

  const details = errorObj.details ?? data.details;

  if (details && typeof details === 'object') {
    if ('reason' in details && typeof (details as any).reason === 'string' && (details as any).reason.trim()) {
      return (details as any).reason.trim();
    }
    if ('message' in details && typeof (details as any).message === 'string' && (details as any).message.trim()) {
      return (details as any).message.trim();
    }
  } else if (typeof details === 'string' && details.trim()) {
    return details.trim();
  }

  return undefined;
}

/**
 * Checks if an error payload or status code indicates an account suspension.
 */
export function isAccountSuspendedError(errorData: unknown, statusCode?: number): boolean {
  if (!errorData || typeof errorData !== 'object') {
    return false;
  }

  const data = errorData as Record<string, unknown>;
  const status = statusCode ?? (data.statusCode as number) ?? (data.status as number);
  const code =
    (data.code as string) ||
    (data.error && typeof data.error === 'object' && (data.error as Record<string, unknown>).code);

  return (
    code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
    (status === HTTP_STATUS.FORBIDDEN && code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
  );
}

export function isAccountSuspensionActive(): boolean {
  return isSuspensionInProgress;
}

export function resetAccountSuspensionState(): void {
  if (suspensionTimeoutId) {
    clearTimeout(suspensionTimeoutId);
    suspensionTimeoutId = null;
  }
  isSuspensionInProgress = false;
}

/**
 * Executes the unified Account Suspension flow:
 * 1. Single-flight lock preventing duplicate concurrent calls from failing endpoints.
 * 2. Invalidates the auth epoch so any parallel in-flight network requests cannot restore/re-authenticate.
 * 3. Immediately clears sensitive TanStack Query cache.
 * 4. Updates auth store with `accountSuspended: true` and the dynamic warning message.
 * 5. Fires a persistent warning toast across view transitions.
 * 6. Logs out the user, clearing tokens, and redirects to login (`/`), preserving the suspension warning on the login form.
 */
export function triggerAccountSuspension(
  param?: string | TriggerSuspensionOptions
): void {
  const reason = typeof param === 'string' ? param : param?.reason;
  const durationMs =
    typeof param === 'object' && param?.durationMs !== undefined ? param.durationMs : 2000;
  const immediateRedirect =
    typeof param === 'object' && param?.immediateRedirect !== undefined
      ? param.immediateRedirect
      : false;

  const warningMessage = buildSuspensionWarningMessage(reason);

  if (isSuspensionInProgress) {
    try {
      useAuthStore.getState().setAccountSuspended(true, warningMessage);
    } catch {
      // Ignore
    }
    return;
  }

  isSuspensionInProgress = true;

  // 1. Invalidate auth epoch to immediately orphan all in-flight promises
  invalidateAuthEpoch();

  // 2. Immediately evict React Query cache so stale protected data is never visible
  const queryClient = getRegisteredQueryClient();
  if (queryClient) {
    try {
      queryClient.clear();
    } catch (err) {
      console.warn('[AccountSuspensionManager] Query cache eviction error:', err);
    }
  }

  // 3. Mark store as unauthenticated and set the suspension warning
  try {
    useAuthStore.getState().setStatus('unauthenticated');
    useAuthStore.setState({ accessToken: null });
    useAuthStore.getState().setAccountSuspended(true, warningMessage);
  } catch (err) {
    console.error('[AccountSuspensionManager] Store update error:', err);
  }

  // 4. Trigger persistent warning toast so the user receives immediate feedback
  try {
    toast.warning(warningMessage, 'Account Suspended', 12000);
  } catch {
    // Non-DOM or testing environment safe fallback
  }

  const finalizeLogoutAndRedirect = () => {
    try {
      // Clear client session and tokens while preserving the suspension message for LoginForm
      useAuthStore.getState().clearSession();
      useAuthStore.getState().setAccountSuspended(true, warningMessage);
    } catch {
      tokenStorage.clearAll();
    }

    isSuspensionInProgress = false;
    suspensionTimeoutId = null;

    const navigateHandler = getSessionExpirationNavigateHandler();
    if (navigateHandler) {
      navigateHandler(LOGIN_ROUTE);
      return;
    }

    if (typeof window !== 'undefined') {
      try {
        if (window.location.pathname !== LOGIN_ROUTE && window.location.pathname !== '/') {
          window.location.href = LOGIN_ROUTE;
        }
      } catch {
        // Restricted environment
      }
    }
  };

  if (immediateRedirect || isExplicitlyLoggedOut()) {
    finalizeLogoutAndRedirect();
  } else {
    suspensionTimeoutId = setTimeout(finalizeLogoutAndRedirect, durationMs);
  }
}
