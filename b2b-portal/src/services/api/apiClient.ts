import { API_ENDPOINTS } from '../../constants/apiEndpoints';
import { API_ERROR_CODES } from '../../constants/errorCodes';
import { HTTP_STATUS } from '../../constants/httpStatus';
import { PORTAL_MESSAGES } from '../../constants/messages';
import { tokenStorage } from '../tokenStorage';
import { refreshAccessTokenApi } from '../authService';
import {
  useAuthStore,
  getActiveRestorePromise,
} from '../../store/useAuthStore';
import { isExplicitlyLoggedOut } from '../tokenStorage';
import { AppApiError, type ApiValidationErrorDetail } from './errors';
import { triggerAccountSuspension } from '../accountSuspensionManager';

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
  params?: Record<string, string | number | boolean | undefined>;
}

/**
 * Universal error response parser
 */
async function parseErrorResponse(response: Response): Promise<AppApiError> {
  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  let errorData: Record<string, unknown> = {};

  if (isJson) {
    try {
      errorData = (await response.json()) as Record<string, unknown>;
    } catch {
      // Safe fallback
    }
  }

  let message =
    response.status === HTTP_STATUS.UNAUTHORIZED
      ? PORTAL_MESSAGES.AUTH.SESSION_EXPIRED
      : `HTTP ${response.status}: Request failed`;
  let code = 'API_ERROR';
  let details: ApiValidationErrorDetail[] | null = null;
  let rawDetails: unknown = undefined;
  let reason: string | undefined = undefined;
  const fieldErrors: Record<string, string> = {};

  if (errorData && typeof errorData === 'object') {
    const errorObj =
      errorData.error && typeof errorData.error === 'object'
        ? (errorData.error as Record<string, unknown>)
        : errorData;

    if (typeof errorObj.message === 'string') message = errorObj.message;
    if (typeof errorObj.code === 'string') code = errorObj.code;

    const detailsCandidate = errorObj.details ?? errorData.details;
    if (Array.isArray(detailsCandidate)) {
      details = detailsCandidate as ApiValidationErrorDetail[];
      rawDetails = detailsCandidate;
    } else if (detailsCandidate && typeof detailsCandidate === 'object') {
      rawDetails = detailsCandidate;
      if ('reason' in detailsCandidate && typeof (detailsCandidate as any).reason === 'string') {
        reason = (detailsCandidate as any).reason.trim();
      } else if ('message' in detailsCandidate && typeof (detailsCandidate as any).message === 'string') {
        reason = (detailsCandidate as any).message.trim();
      }
    } else if (typeof detailsCandidate === 'string') {
      rawDetails = detailsCandidate;
      reason = detailsCandidate.trim();
    }

    if (errorData.errors && typeof errorData.errors === 'object') {
      Object.entries(errorData.errors).forEach(([field, msg]) => {
        if (typeof msg === 'string') fieldErrors[field] = msg;
        else if (Array.isArray(msg) && typeof msg[0] === 'string') fieldErrors[field] = msg[0];
      });
    }
  }

  return new AppApiError(message, response.status, code, details, fieldErrors, rawDetails, reason);
}

function isAuthEndpoint(url: string): boolean {
  if (!url) return false;
  return (
    url.includes(API_ENDPOINTS.AUTH.LOGIN) ||
    url.includes(API_ENDPOINTS.AUTH.REFRESH) ||
    url.includes(API_ENDPOINTS.AUTH.SETUP_PASSWORD) ||
    url.includes(API_ENDPOINTS.AUTH.FORGOT_PASSWORD) ||
    url.includes(API_ENDPOINTS.AUTH.VERIFY_RESET_TOKEN) ||
    url.includes(API_ENDPOINTS.AUTH.RESET_PASSWORD)
  );
}

/**
 * Clean HTTP Client abstraction conforming to Dependency Inversion Principle (DIP).
 */
export class ApiClient {
  private async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { requiresAuth = true, params, headers = {}, ...customConfig } = options;

    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes('?') ? '&' : '?') + queryString;
      }
    }

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers as Record<string, string>),
    };

    // If an auth restoration is actively running, hold non-auth requests until it settles
    const authStatus = useAuthStore.getState().status;
    const isMe = url.includes(API_ENDPOINTS.AUTH.ME);
    if (authStatus === 'checking' && !isExplicitlyLoggedOut() && !isAuthEndpoint(url) && !isMe) {
      const activeRestore = getActiveRestorePromise();
      if (activeRestore) {
        try {
          await activeRestore;
        } catch {
          // Handled downstream by request evaluation
        }
      }
    }

    if (requiresAuth && !isAuthEndpoint(url)) {
      let token = useAuthStore.getState().accessToken || tokenStorage.getAccessToken();
      if (token && tokenStorage.isAccessTokenExpired(token)) {
        try {
          token = await refreshAccessTokenApi();
        } catch {
          // Fall through to request; 401 handler will catch
        }
      }
      if (token && !requestHeaders.Authorization) {
        requestHeaders.Authorization = `Bearer ${token}`;
      }
    }

    const config: RequestInit = {
      ...customConfig,
      headers: requestHeaders,
      credentials: 'include',
    };

    let response: Response;
    try {
      response = await fetch(url, config);
    } catch (err) {
      if (err instanceof TypeError && err.message.includes('fetch')) {
        throw new AppApiError(
          'Unable to reach server. Please check your network connection.',
          0,
          'NETWORK_ERROR'
        );
      }
      throw err;
    }

    // If 401 occurs on an authenticated endpoint, attempt automatic token rotation and retry once
    if (response.status === HTTP_STATUS.UNAUTHORIZED && requiresAuth && !isAuthEndpoint(url)) {
      const sentToken = requestHeaders.Authorization?.replace(/^Bearer\s+/i, '');
      const currentToken = useAuthStore.getState().accessToken || tokenStorage.getAccessToken();

      // If a sibling request already refreshed the token in parallel, reuse it directly
      if (currentToken && currentToken !== sentToken) {
        requestHeaders.Authorization = `Bearer ${currentToken}`;
        response = await fetch(url, {
          ...config,
          headers: requestHeaders,
        });
      } else {
        try {
          const refreshedToken = await refreshAccessTokenApi();
          if (refreshedToken) {
            requestHeaders.Authorization = `Bearer ${refreshedToken}`;
            response = await fetch(url, {
              ...config,
              headers: requestHeaders,
            });
          }
        } catch {
          // If refresh fails, let parseErrorResponse build the AppApiError
        }
      }
    }

    if (!response.ok) {
      const apiError = await parseErrorResponse(response);
      if (
        apiError.code === API_ERROR_CODES.ACCOUNT_SUSPENDED ||
        (apiError.statusCode === HTTP_STATUS.FORBIDDEN && apiError.code === API_ERROR_CODES.ACCOUNT_SUSPENDED)
      ) {
        triggerAccountSuspension(apiError.reason || apiError.message);
      }
      throw apiError;
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      return data as T;
    }

    return {} as T;
  }

  public get<T>(endpoint: string, options?: Omit<RequestOptions, 'method'>): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  public post<T>(
    endpoint: string,
    data?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  public put<T>(
    endpoint: string,
    data?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  public patch<T>(
    endpoint: string,
    data?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  public delete<T>(endpoint: string, options?: Omit<RequestOptions, 'method'>): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
export default apiClient;
