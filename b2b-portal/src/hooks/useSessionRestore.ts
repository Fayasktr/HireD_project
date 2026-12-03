import { useEffect } from 'react';
import { API_ERROR_CODES } from '../constants/errorCodes';
import { HTTP_STATUS } from '../constants/httpStatus';
import {
  useAuthStore,
  getAuthEpoch,
  setActiveRestorePromise,
  extractMinimalCompany,
  extractMinimalUser,
} from '../store/useAuthStore';
import {
  tokenStorage,
  isExplicitlyLoggedOut,
  hasActiveSessionIndicator,
} from '../services/tokenStorage';
import {
  getCompanyProfileApi,
  refreshAccessTokenApi,
  AuthApiError,
} from '../services/authService';
import { triggerSessionExpiration } from '../services/sessionExpirationManager';
import { triggerAccountSuspension } from '../services/accountSuspensionManager';

let restorePromise: Promise<void> | null = null;

export function shouldAttemptSessionRestore(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  // If the user has explicitly signed out, do not attempt to restore that session
  if (isExplicitlyLoggedOut()) {
    return false;
  }

  // If there is no active session indicator and no candidate token, no session exists to restore
  if (!hasActiveSessionIndicator() && !tokenStorage.getAccessToken()) {
    return false;
  }

  return true;
}

export function restoreSessionOnce(options?: { force?: boolean }): Promise<void> {
  if (restorePromise) {
    return restorePromise;
  }

  if (!options?.force && isExplicitlyLoggedOut()) {
    useAuthStore.getState().setStatus('unauthenticated');
    return Promise.resolve();
  }

  restorePromise = (async () => {
    const startEpoch = getAuthEpoch();
    const currentToken = useAuthStore.getState().accessToken;
    const candidateToken = currentToken || tokenStorage.getAccessToken();
    const isStale = () => getAuthEpoch() !== startEpoch || isExplicitlyLoggedOut();

    // ─── STEP 1: If a candidate token exists, validate via GET /api/v1/company/auth/me ─────────
    if (candidateToken && !tokenStorage.isAccessTokenExpired(candidateToken)) {
      if (isStale()) return;

      try {
        const profileRes = await getCompanyProfileApi(candidateToken);
        if (isStale()) return;

        const companyData = profileRes.data;
        const minimalComp = extractMinimalCompany({
          id: companyData.id,
          companyName: companyData.companyName,
          contactEmail: companyData.contactEmail,
          isActive: companyData.isActive,
        });

        useAuthStore.getState().setSession({
          accessToken: candidateToken,
          expiresIn: tokenStorage.getTokenExpiry()
            ? Math.max(0, Math.floor((tokenStorage.getTokenExpiry()! - Date.now()) / 1000))
            : 900,
          company: minimalComp,
          user: {
            id: companyData.id,
            email: companyData.contactEmail,
            companyName: companyData.companyName,
          },
        });
        return;
      } catch (err) {
        if (isStale()) return;

        const authErr = err as AuthApiError;
        if (
          authErr.code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
          (authErr.statusCode === HTTP_STATUS.FORBIDDEN && authErr.code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
        ) {
          triggerAccountSuspension({
            reason: authErr.reason || authErr.message,
            immediateRedirect: true,
          });
          return;
        }

        // If /me returned 401: access token is expired or revoked. Fall through to Step 2.
        if (authErr.statusCode !== HTTP_STATUS.UNAUTHORIZED) {
          // Network errors or 5xx temporary server errors:
          // Do not treat as definitive logout; do not trigger session expiration.
          if (authErr.code === 'NETWORK_ERROR' || (authErr.statusCode && authErr.statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR)) {
            useAuthStore.getState().setStatus('unauthenticated');
            return;
          }
          if (authErr.statusCode === HTTP_STATUS.FORBIDDEN) {
            useAuthStore.getState().setStatus('unauthenticated');
            return;
          }
        }
      }
    }

    // ─── STEP 2: Fall back to refresh endpoint via refreshAccessTokenApi ───────
    // Reads browser HttpOnly cookie 'hired_company_refresh', rotates token, and confirms with /me
    try {
      const newAccessToken = await refreshAccessTokenApi();
      if (isStale()) return;

      // Verify the rotated token through /me before establishing authenticated state
      const profileRes = await getCompanyProfileApi(newAccessToken);
      if (isStale()) return;

      const companyData = profileRes.data;
      const minimalComp = extractMinimalCompany({
        id: companyData.id,
        companyName: companyData.companyName,
        contactEmail: companyData.contactEmail,
        isActive: companyData.isActive,
      });

      useAuthStore.getState().setSession({
        accessToken: newAccessToken,
        expiresIn: 900,
        company: minimalComp,
        user: extractMinimalUser({
          id: companyData.id,
          email: companyData.contactEmail,
          companyName: companyData.companyName,
        }),
      });
    } catch (err) {
      if (getAuthEpoch() === startEpoch && !isExplicitlyLoggedOut()) {
        const authErr = err as AuthApiError;
        if (
          authErr.code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
          (authErr.statusCode === HTTP_STATUS.FORBIDDEN && authErr.code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
        ) {
          triggerAccountSuspension({
            reason: authErr.reason || authErr.message,
            immediateRedirect: true,
          });
          return;
        }

        const isDefinitiveFailure =
          authErr.statusCode === HTTP_STATUS.UNAUTHORIZED ||
          authErr.statusCode === HTTP_STATUS.FORBIDDEN ||
          authErr.code === 'INVALID_REFRESH_TOKEN' ||
          authErr.code === API_ERROR_CODES.UNAUTHORIZED;

        if (isDefinitiveFailure && (hasActiveSessionIndicator() || Boolean(candidateToken))) {
          triggerSessionExpiration();
        } else {
          useAuthStore.getState().setStatus('unauthenticated');
          useAuthStore.setState({ accessToken: null });
        }
      }
    } finally {
      restorePromise = null;
      setActiveRestorePromise(null);
    }
  })();

  setActiveRestorePromise(restorePromise);
  return restorePromise;
}

export function resetRestorePromise(): void {
  restorePromise = null;
  setActiveRestorePromise(null);
}

export function useSessionRestore(): void {
  useEffect(() => {
    if (!shouldAttemptSessionRestore()) {
      useAuthStore.getState().setStatus('unauthenticated');
      return;
    }
    restoreSessionOnce();
  }, []);
}

export default useSessionRestore;

