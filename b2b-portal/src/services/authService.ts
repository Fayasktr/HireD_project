import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { HTTP_STATUS } from '../constants/httpStatus';
import { API_ERROR_CODES } from '../constants/errorCodes';
import { PORTAL_MESSAGES } from '../constants/messages';
import { useAuthStore, getAuthEpoch, type CompanyUser } from '../store/useAuthStore';
import { tokenStorage } from './tokenStorage';
import { triggerSessionExpiration } from './sessionExpirationManager';
import { triggerAccountSuspension } from './accountSuspensionManager';
import { AppApiError } from './api/errors';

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

export class AuthApiError extends AppApiError {
  constructor(
    message: string,
    statusCode: number = HTTP_STATUS.BAD_REQUEST,
    code: string = 'AUTH_ERROR',
    fieldErrors: Record<string, string> = {},
    rawDetails?: unknown,
    reason?: string
  ) {
    super(message, statusCode, code, null, fieldErrors, rawDetails, reason);
    this.name = 'AuthApiError';
  }
}

/**
 * Parses API error payloads into structured AuthApiError
 */
function handleApiError(data: any, statusCode: number, defaultMessage: string): never {
  let message = defaultMessage;
  let code: string | undefined;
  let reason: string | undefined;
  let rawDetails: unknown = undefined;
  const fieldErrors: Record<string, string> = {};

  if (data && typeof data === 'object') {
    code = data.error?.code || data.code;

    if (data.error?.message) {
      message = data.error.message;
    } else if (data.message) {
      message = data.message;
    }

    const detailsCandidate = data.error?.details ?? data.details;
    if (Array.isArray(detailsCandidate)) {
      rawDetails = detailsCandidate;
      detailsCandidate.forEach((d: ApiErrorDetail) => {
        if (d.field && d.message) {
          fieldErrors[d.field] = d.message;
        }
      });

      if (
        detailsCandidate.length > 0 &&
        (!data.error?.message || data.error.message === 'Request payload validation failed.')
      ) {
        message = detailsCandidate.map((d: ApiErrorDetail) => d.message).join('. ');
      }
    } else if (detailsCandidate && typeof detailsCandidate === 'object') {
      rawDetails = detailsCandidate;
      if ('reason' in detailsCandidate && typeof detailsCandidate.reason === 'string') {
        reason = detailsCandidate.reason.trim();
      } else if ('message' in detailsCandidate && typeof detailsCandidate.message === 'string') {
        reason = detailsCandidate.message.trim();
      }
    } else if (typeof detailsCandidate === 'string') {
      rawDetails = detailsCandidate;
      reason = detailsCandidate.trim();
    }
  }

  if (
    code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
    (statusCode === HTTP_STATUS.FORBIDDEN && code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
  ) {
    triggerAccountSuspension({ reason: reason || message, immediateRedirect: true });
  }

  throw new AuthApiError(message, statusCode, code, fieldErrors, rawDetails, reason);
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
    const expiresIn = data.data?.expiresIn;

    if (token && typeof token === 'string' && !data.data?.requiresPasswordChange) {
      tokenStorage.setAccessToken(token, expiresIn);
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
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
    throw new AuthApiError(
      'Setup token is missing or expired. Please sign in again.',
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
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
      tokenStorage.setAccessToken(data.data.accessToken, data.data.expiresIn);
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while setting up your password.'
    );
  }
}

export const DEFAULT_SESSION_EXPIRED_MESSAGE = PORTAL_MESSAGES.AUTH.SESSION_EXPIRED;

/**
 * Triggers session expiration alert and countdown.
 */
export function notifySessionExpired(_message: string = DEFAULT_SESSION_EXPIRED_MESSAGE): void {
  triggerSessionExpiration({ durationMs: 2000 });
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

async function doSilentRefresh(): Promise<string> {
  const currentEpoch = getAuthEpoch();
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
    const status = response.status;
    const code = data?.error?.code || (data as any)?.code;
    const detailsCandidate = data?.error?.details ?? (data as any)?.details;
    const reason =
      detailsCandidate && typeof detailsCandidate === 'object' && 'reason' in detailsCandidate
        ? String(detailsCandidate.reason)
        : typeof detailsCandidate === 'string'
        ? detailsCandidate
        : undefined;

    if (
      code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
      (status === HTTP_STATUS.FORBIDDEN && code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
    ) {
      triggerAccountSuspension({ reason, immediateRedirect: true });
    } else if (status === HTTP_STATUS.UNAUTHORIZED || status === HTTP_STATUS.FORBIDDEN) {
      triggerSessionExpiration();
    }
    throw new AuthApiError(
      data?.error?.message || data?.message || 'Session expired. Please log in again.',
      response.status,
      code || API_ERROR_CODES.UNAUTHORIZED,
      {},
      detailsCandidate,
      reason
    );
  }

  const newAccessToken = data.data?.accessToken;
  const expiresIn = data.data?.expiresIn || 900;

  if (!newAccessToken || typeof newAccessToken !== 'string') {
    throw new AuthApiError('Malformed refresh response: missing accessToken', HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  if (getAuthEpoch() !== currentEpoch) {
    throw new Error('Session invalidated by logout during refresh');
  }

  tokenStorage.setAccessToken(newAccessToken, expiresIn);
  useAuthStore.getState().setAccessToken(newAccessToken, expiresIn);

  return newAccessToken;
}

async function performRefreshWithLock(): Promise<string> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks?.request) {
    return navigator.locks.request('hired_company_refresh_lock', async () => {
      return doSilentRefresh();
    });
  }
  return doSilentRefresh();
}

/**
 * Rotates the company session access token via POST /api/v1/company/auth/refresh.
 *
 * Backend reads the 'hired_company_refresh' HttpOnly cookie.
 * On success, backend sets a rotated refresh cookie and returns { accessToken, expiresIn: 900 }.
 * Coordinated via Web Locks API ('hired_company_refresh_lock') and single-flight promise.
 */
export async function refreshAccessTokenApi(): Promise<string> {
  if (activeRefreshTokenPromise) {
    return activeRefreshTokenPromise;
  }

  activeRefreshTokenPromise = (async () => {
    try {
      return await performRefreshWithLock();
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
 * then purges local client state. Uses HttpOnly cookie directly without sending refreshToken in body.
 */
export async function logoutCompanyApi(): Promise<void> {
  const activeToken = tokenStorage.getAccessToken();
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
 * Does NOT treat network drops as session expiration.
 */
export async function getCompanyProfileApi(
  accessToken: string
): Promise<CompanyProfileResponse> {
  if (!accessToken || !accessToken.trim()) {
    throw new AuthApiError('Access token is required', HTTP_STATUS.UNAUTHORIZED, API_ERROR_CODES.UNAUTHORIZED);
  }

  console.log('[API Service] GET request to profile endpoint:', API_ENDPOINTS.AUTH.ME);

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.ME, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken.trim()}`,
      },
      credentials: 'include',
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: CompanyProfileResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text } as CompanyProfileResponse));

    if (!response.ok || data.success === false) {
      handleApiError(data, response.status, 'Failed to fetch company profile.');
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while retrieving profile.'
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
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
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
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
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

    tokenStorage.clearAll();

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while resetting your password.'
    );
  }
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
  clientTimestamp?: string;
}

export interface ChangePasswordApiResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: unknown;
  error?: ApiErrorPayload;
}

/**
 * Authenticated Password Reset / Change API for logged-in company user.
 * Sends current and new passwords to the authenticated change password endpoint.
 */
export async function changePasswordCompanyApi(
  payload: ChangePasswordPayload
): Promise<{ message: string }> {
  const token = tokenStorage.getAccessToken();
  if (!token || !token.trim()) {
    throw new AuthApiError(
      PORTAL_MESSAGES.AUTH.SESSION_EXPIRED,
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  try {
    const response = await fetch(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
      },
      credentials: 'include',
      body: JSON.stringify({
        currentPassword: payload.currentPassword,
        newPassword: payload.newPassword,
        confirmPassword: payload.confirmPassword || payload.newPassword,
        clientTimestamp: payload.clientTimestamp || new Date().toISOString(),
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: ChangePasswordApiResponse = isJson
      ? await response.json().catch(() => ({}))
      : await response.text().then((text) => ({ message: text }));

    if (!response.ok || data.success === false) {
      const errorMsg =
        data.error?.message ||
        data.message ||
        (response.status === HTTP_STATUS.NOT_FOUND
          ? 'Password change service is currently unavailable. Please contact support.'
          : response.status === HTTP_STATUS.UNAUTHORIZED
          ? 'Current password is incorrect or session expired.'
          : 'Failed to update password. Please check your credentials.');
      throw new AuthApiError(
        errorMsg,
        response.status,
        data.error?.code || 'CHANGE_PASSWORD_ERROR'
      );
    }

    return { message: data.message || 'Password changed successfully.' };
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach authentication server. Please check your network',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while changing your password.'
    );
  }
}

export interface UpdateCompanyProfilePayload {
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
}

/**
 * Updates editable primary contact details on the company profile.
 * PATCH /api/v1/company/profile
 */
export async function updateCompanyProfileApi(
  payload: UpdateCompanyProfilePayload
): Promise<CompanyProfileResponse> {
  const token = tokenStorage.getAccessToken();
  if (!token || !token.trim()) {
    throw new AuthApiError(
      PORTAL_MESSAGES.AUTH.SESSION_EXPIRED,
      HTTP_STATUS.UNAUTHORIZED,
      API_ERROR_CODES.UNAUTHORIZED
    );
  }

  try {
    const response = await fetch(API_ENDPOINTS.COMPANY.PROFILE, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data: CompanyProfileResponse = isJson
      ? await response.json().catch(() => ({} as CompanyProfileResponse))
      : ({ message: await response.text() } as CompanyProfileResponse);

    if (!response.ok || data.success === false) {
      const errorMsg =
        data.error?.message ||
        data.message ||
        (response.status === HTTP_STATUS.NOT_FOUND
          ? 'Profile update endpoint is not yet available on the backend.'
          : 'Failed to update company contact details.');
      throw new AuthApiError(
        errorMsg,
        response.status,
        data.error?.code || 'UPDATE_PROFILE_ERROR'
      );
    }

    return data;
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new AuthApiError(
        'Unable to reach server. Please check your network connection.',
        0,
        'NETWORK_ERROR'
      );
    }

    throw new AuthApiError(
      (error as Error).message || 'An unexpected error occurred while updating profile.'
    );
  }
}
