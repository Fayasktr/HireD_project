import { tokenStorage } from '../tokenStorage';
import { notifySessionExpired, refreshAccessTokenApi } from '../authService';
import { AppApiError, type ApiValidationErrorDetail } from './errors';

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
  params?: Record<string, string | number | boolean | undefined>;
}

/**
 * Universal error response parser
 */
async function parseErrorResponse(response: Response): Promise<AppApiError> {
  if (response.status === 401) {
    notifySessionExpired();
  }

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
    response.status === 401
      ? 'Session expired. Please log in again.'
      : `HTTP ${response.status}: Request failed`;
  let code = 'API_ERROR';
  let details: ApiValidationErrorDetail[] | null = null;
  const fieldErrors: Record<string, string> = {};

  if (errorData && typeof errorData === 'object') {
    // Nested { error: { message, code, details } }
    if (errorData.error && typeof errorData.error === 'object') {
      const nested = errorData.error as Record<string, unknown>;
      if (typeof nested.message === 'string') message = nested.message;
      if (typeof nested.code === 'string') code = nested.code;
      if (Array.isArray(nested.details)) details = nested.details as ApiValidationErrorDetail[];
    } else if (typeof errorData.message === 'string') {
      message = errorData.message;
      if (typeof errorData.code === 'string') code = errorData.code;
      if (Array.isArray(errorData.details)) details = errorData.details as ApiValidationErrorDetail[];
    }

    // Direct field-based error dict { errors: { field: msg } }
    if (errorData.errors && typeof errorData.errors === 'object') {
      Object.entries(errorData.errors).forEach(([field, msg]) => {
        if (typeof msg === 'string') fieldErrors[field] = msg;
        else if (Array.isArray(msg) && typeof msg[0] === 'string') fieldErrors[field] = msg[0];
      });
    }
  }

  return new AppApiError(message, response.status, code, details, fieldErrors);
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

    if (requiresAuth) {
      let token = tokenStorage.getAccessToken();
      if (token && tokenStorage.isAccessTokenExpired() && tokenStorage.hasSession()) {
        try {
          token = await refreshAccessTokenApi();
        } catch {
          // Fall through to request; 401 handler will handle expiration
        }
      }
      if (token) {
        requestHeaders.Authorization = `Bearer ${token}`;
      }
    }

    const config: RequestInit = {
      ...customConfig,
      headers: requestHeaders,
      credentials: 'include',
    };

    let response = await fetch(url, config);

    // If 401 occurs on an authenticated endpoint, attempt automatic token rotation and retry once
    if (response.status === 401 && requiresAuth) {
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
        // If refresh fails, parseErrorResponse handles session termination
      }
    }

    if (!response.ok) {
      const apiError = await parseErrorResponse(response);
      throw apiError;
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      return data as T;
    }

    return {} as T;
  }

  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
