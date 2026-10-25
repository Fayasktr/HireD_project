import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { useAuthStore, type CompanyUser } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { tokenStorage } from './tokenStorage';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorPayload {
  code?: string;
  message?: string;
  details?: ApiErrorDetail[] | null;
}

export interface CompanyProfile {
  id: string;
  companyName: string;
  contactEmail: string;
  isActive?: boolean;
  [key: string]: unknown;
}

export interface LoginApiResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  token?: string;
  accessToken?: string;
  data?: {
    id?: string;
    companyName?: string | null;
    contactEmail?: string;
    requiresPasswordChange?: boolean;
    mustChangePassword?: boolean;
    must_change_password?: boolean;
    setupToken?: string;
    token?: string;
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: number;
    company?: CompanyProfile;
    user?: CompanyUser;
    [key: string]: unknown;
  };
  user?: CompanyUser;
  error?: ApiErrorPayload;
  timestamp?: string;
  requestId?: string;
}

export interface SetupPasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SetupPasswordResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    accessToken: string;
    refreshToken?: string;
    expiresIn?: number;
    id?: string;
    companyName?: string;
    contactEmail?: string;
    company?: CompanyProfile;
    [key: string]: unknown;
  };
  error?: ApiErrorPayload;
}

export interface CompanyProfileResponse {
  success: boolean;
  statusCode: number;
  message?: string;
  data: CompanyProfile;
  error?: ApiErrorPayload;
}

import { AppApiError } from './api/errors';

export class AuthApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'AUTH_ERROR',
    fieldErrors: Record<string, string> = {}
  ) {
    super(message, statusCode, code, null, fieldErrors);
    this.name = 'AuthApiError';
  }
}

/**
 * Parses API error payloads into structured AuthApiError
 */
function handleApiError(data: any, statusCode: number, defaultMessage: string): never {
  let message = defaultMessage;
  let code: string | undefined;
  const fieldErrors: Record<string, string> = {};

  if (data && typeof data === 'object') {
    code = data.error?.code;

    if (data.error?.message) {
      message = data.error.message;
    } else if (data.message) {
      message = data.message;
    }

    if (Array.isArray(data.error?.details)) {
      data.error.details.forEach((d: ApiErrorDetail) => {
        if (d.field && d.message) {
          fieldErrors[d.field] = d.message;
        }
      });

      if (
        data.error.details.length > 0 &&
        (!data.error?.message || data.error.message === 'Request payload validation failed.')
      ) {
        message = data.error.details.map((d: ApiErrorDetail) => d.message).join('. ');
      }
    }
  }

  throw new AuthApiError(message, statusCode, code, fieldErrors);
}

/**
 * Step 1: Login API
 * Method: POST
 * URL: /api/v1/company/auth/login
 */
export async function loginCompanyApi(
  credentials: LoginCredentials
): Promise<LoginApiResponse> {
  console.log('[API Service] POST request to login endpoint:', API_ENDPOINTS.AUTH.LOGIN, {
    email: credentials.email.trim(),
    hasPassword: Boolean(credentials.password),
  });

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.LOGIN, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        email: credentials.email.trim(),
        password: credentials.password,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: LoginApiResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[API Service] Login response received (status ' + response.status + '):', data);

    if (!response.ok || data.success === false) {
      handleApiError(data, response.status, 'Authentication failed. Please verify your credentials.');
    }

    // Persist JWT token if permanent accessToken is present
    const token =
      data.accessToken ||
      data.data?.accessToken;

    if (token && typeof token === 'string' && !data.data?.requiresPasswordChange) {
      tokenStorage.setAccessToken(token);
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network or devtunnel connection.'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred during login.'
    );
  }
}

/**
 * Step 2: Set Permanent Password & Activate Account
 * Method: POST
 * URL: /api/v1/company/auth/setup-password
 * Headers: Authorization: Bearer <setupToken>, Content-Type: application/json
 */
export async function setupPasswordApi(
  payload: SetupPasswordPayload,
  setupToken: string
): Promise<SetupPasswordResponse> {
  console.log('[API Service] POST request to setup-password endpoint:', API_ENDPOINTS.AUTH.SETUP_PASSWORD);

  if (!setupToken) {
    throw new AuthApiError('Setup token is missing or expired. Please sign in again.', 401, 'UNAUTHORIZED');
  }

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.SETUP_PASSWORD, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${setupToken.trim()}`,
      },
      credentials: 'include',
      body: JSON.stringify({
        currentPassword: payload.currentPassword,
        newPassword: payload.newPassword,
        confirmPassword: payload.confirmPassword,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: SetupPasswordResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    console.log('[API Service] Setup password response (status ' + response.status + '):', data);

    if (!response.ok || data.success === false) {
      handleApiError(data, response.status, 'Failed to update permanent password. Please check the rules.');
    }

    // Persist permanent access token upon activation
    if (data.data?.accessToken) {
      tokenStorage.setAccessToken(data.data.accessToken);
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network or devtunnel connection.'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while setting up your password.'
    );
  }
}

let lastSessionExpiredWarning = 0;

export const DEFAULT_SESSION_EXPIRED_MESSAGE = 'Session expired. Please log in again.';

/**
 * Warns the user when an active session has expired or failed,
 * clears local auth credentials, and prompts the user to log in again.
 */
export function notifySessionExpired(message: string = DEFAULT_SESSION_EXPIRED_MESSAGE): void {
  const isAuth = useAuthStore.getState().isAuthenticated || Boolean(tokenStorage.getAccessToken());
  if (!isAuth) {
    return;
  }

  const now = Date.now();
  // Throttle warning toasts to at most once every 3.5 seconds to prevent spam
  if (now - lastSessionExpiredWarning < 3500) {
    return;
  }
  lastSessionExpiredWarning = now;

  toast.warning(message, 'Session Expired', 6000);

  try {
    useAuthStore.getState().logout();
  } catch (err) {
    console.error('[AuthService] Error clearing auth session:', err);
  }
}

export interface RefreshTokenApiResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    accessToken: string;
    expiresIn: number;
  };
  error?: ApiErrorPayload;
}

let activeRefreshTokenPromise: Promise<string> | null = null;

/**
 * Rotates the company session access token via POST /api/v1/company/auth/refresh.
 *
 * Backend reads the 'hired_company_refresh' HttpOnly cookie.
 * On success, backend sets a rotated refresh cookie and returns { accessToken, expiresIn: 900 }.
 *
 * Replay protection:
 * If a prior refresh cookie is replayed, the backend revokes active sessions.
 * To avoid race conditions and replay rejections from multiple concurrent requests,
 * all concurrent refresh calls share a single in-flight promise (mutex lock).
 */
export async function refreshAccessTokenApi(): Promise<string> {
  if (activeRefreshTokenPromise) {
    return activeRefreshTokenPromise;
  }

  activeRefreshTokenPromise = (async () => {
    try {
      console.log('[API Service] POST request to refresh endpoint:', API_ENDPOINTS.AUTH.REFRESH);

      const response = await fetch(API_ENDPOINTS.AUTH.REFRESH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'include',
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const data: RefreshTokenApiResponse = isJson
        ? await response.json().catch(() => ({}))
        : await response.text().then((text) => ({ message: text } as RefreshTokenApiResponse));

      if (!response.ok || data.success === false) {
        console.warn('[API Service] Refresh token failed (HTTP ' + response.status + '):', data);
        notifySessionExpired();
        throw new AuthApiError(
          data?.error?.message || data?.message || 'Session expired. Please log in again.',
          response.status,
          data?.error?.code || 'UNAUTHORIZED'
        );
      }

      const newAccessToken = data.data?.accessToken;
      if (!newAccessToken || typeof newAccessToken !== 'string') {
        throw new AuthApiError('Malformed refresh response: missing accessToken', 500);
      }

      tokenStorage.setAccessToken(newAccessToken);
      useAuthStore.getState().setAccessToken(newAccessToken);

      return newAccessToken;
    } finally {
      activeRefreshTokenPromise = null;
    }
  })();

  return activeRefreshTokenPromise;
}

/**
 * Company Logout API
 * Method: POST /api/v1/company/auth/logout
 *
 * Instructs backend to revoke refresh token and clear the hired_company_refresh cookie,
 * then purges local client state.
 */
export async function logoutCompanyApi(): Promise<void> {
  const activeToken = tokenStorage.getAccessToken();
  const refreshToken = tokenStorage.getRefreshToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (activeToken && activeToken.trim()) {
    headers['Authorization'] = `Bearer ${activeToken.trim()}`;
  }

  try {
    console.log('[API Service] POST request to logout endpoint:', API_ENDPOINTS.AUTH.LOGOUT);
    const response = await fetch(API_ENDPOINTS.AUTH.LOGOUT, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({
        refreshToken: refreshToken || undefined,
      }),
    });

    if (!response.ok) {
      console.warn(`[logoutCompanyApi] Backend returned HTTP ${response.status} on logout.`);
    }
  } catch (error) {
    console.error('[logoutCompanyApi] Network or server error during logout request:', error);
  } finally {
    useAuthStore.getState().logout();
  }
}

/**
 * Step 3: Get Logged-In Company Profile
 * Method: GET
 * URL: /api/v1/company/auth/me
 * Header: Authorization: Bearer <accessToken>
 *
 * If this endpoint returns 401 or token is expired, attempts refreshAccessTokenApi()
 * before failing. If refresh fails, warns user ("Session expired. Please log in again.")
 * and resets the session.
 */
export async function getCompanyProfileApi(
  accessToken: string
): Promise<CompanyProfileResponse> {
  console.log('[API Service] GET request to profile endpoint:', API_ENDPOINTS.AUTH.ME);

  let activeToken = accessToken;
  if (!activeToken || !activeToken.trim() || tokenStorage.isAccessTokenExpired()) {
    try {
      activeToken = await refreshAccessTokenApi();
    } catch {
      notifySessionExpired();
      throw new AuthApiError(DEFAULT_SESSION_EXPIRED_MESSAGE, 401, 'UNAUTHORIZED');
    }
  }

  try {
    let response = await fetch(API_ENDPOINTS.AUTH.ME, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${activeToken.trim()}`,
      },
      credentials: 'include',
    });

    if (response.status === 401) {
      try {
        const refreshedToken = await refreshAccessTokenApi();
        activeToken = refreshedToken;
        response = await fetch(API_ENDPOINTS.AUTH.ME, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${activeToken.trim()}`,
          },
          credentials: 'include',
        });
      } catch {
        // Fall through to error handler
      }
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: CompanyProfileResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    if (!response.ok || data.success === false) {
      notifySessionExpired();
      handleApiError(data, response.status, DEFAULT_SESSION_EXPIRED_MESSAGE);
    }

    return data;
  } catch (error) {
    notifySessionExpired();
    if (error instanceof AuthApiError) {
      throw error;
    }

    throw new AuthApiError(
      (error as Error).message || DEFAULT_SESSION_EXPIRED_MESSAGE
    );
  }
}

/**
 * Step A: Request Password Reset (Zero-Enumeration)
 * Method: POST
 * URL: /api/v1/company/auth/forgot-password
 */
export interface ForgotPasswordPayload {
  email: string;
  clientTimestamp?: string;
  _hp_company_url?: string;
}

export interface ForgotPasswordResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: null;
}

export async function requestForgotPasswordApi(
  payload: ForgotPasswordPayload
): Promise<ForgotPasswordResponse> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const bodyPayload: Record<string, unknown> = {
    email: normalizedEmail,
    clientTimestamp: payload.clientTimestamp || new Date().toISOString(),
  };

  // Honeypot field: must be submitted empty or with bot input
  if (payload._hp_company_url !== undefined) {
    bodyPayload._hp_company_url = payload._hp_company_url;
  }

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: ForgotPasswordResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    if (!response.ok || data.success === false) {
      handleApiError(data, response.status, 'Unable to process password reset request.');
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network or server connection.'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred during password reset request.'
    );
  }
}

/**
 * Step B: Verify Password Reset Token
 * Method: POST
 * URL: /api/v1/company/auth/verify-reset-token
 * Note: Never log raw tokens in logs or console
 */
export interface VerifyResetTokenPayload {
  token: string;
}

export interface VerifyResetTokenResponse {
  success: boolean;
  statusCode?: number;
  message?: string;
  data: {
    valid: boolean;
    maskedEmail?: string;
  };
}

export async function verifyResetTokenApi(
  payload: VerifyResetTokenPayload
): Promise<VerifyResetTokenResponse> {
  const trimmedToken = payload.token.trim();

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.VERIFY_RESET_TOKEN, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        token: trimmedToken,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: VerifyResetTokenResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));


    // Both valid and invalid tokens return HTTP 200 with data.valid
    // HTTP non-200 indicates malformed tokens, network, or server failures
    if (!response.ok) {
      handleApiError(data, response.status, 'Invalid or expired password reset link.');
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network or server connection.'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while verifying your reset link.'
    );
  }
}

/**
 * Step C: Execute Password Reset & Revoke Active Sessions
 * Method: POST
 * URL: /api/v1/company/auth/reset-password
 * Note: Never log passwords or raw tokens
 */
export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
  confirmPassword: string;
  clientTimestamp?: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: null;
}

export async function resetPasswordApi(
  payload: ResetPasswordPayload
): Promise<ResetPasswordResponse> {
  try {
    const response = await fetch(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        token: payload.token.trim(),
        newPassword: payload.newPassword,
        confirmPassword: payload.confirmPassword,
        clientTimestamp: payload.clientTimestamp || new Date().toISOString(),
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: ResetPasswordResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    if (!response.ok || data.success === false) {
      handleApiError(data, response.status, 'Failed to reset password. Please check the requirements.');
    }

    // Clear stale session tokens from storage upon global session revocation
    tokenStorage.clearAll();

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network or server connection.'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while resetting your password.'
    );
  }
}


