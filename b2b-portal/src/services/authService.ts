import { API_ENDPOINTS } from '../constants/apiEndpoints';
import type { CompanyUser } from '../store/useAuthStore';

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

export interface LoginApiResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  token?: string;
  accessToken?: string;
  data?: {
    token?: string;
    accessToken?: string;
    user?: CompanyUser;
    company?: Record<string, unknown>;
    [key: string]: unknown;
  };
  user?: CompanyUser;
  error?: ApiErrorPayload;
  timestamp?: string;
  requestId?: string;
}

export class AuthApiError extends Error {
  statusCode?: number;
  code?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    statusCode?: number,
    code?: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'AuthApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Executes POST request with corporate email and password to the company auth login endpoint
 */
export async function loginCompanyApi(
  credentials: LoginCredentials
): Promise<LoginApiResponse> {
  console.log('[API Service] POST request to endpoint:', API_ENDPOINTS.AUTH.LOGIN, {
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

    console.log('[API Service] Response received (status ' + response.status + '):', data);

    if (!response.ok || data.success === false) {
      let message = 'Authentication failed. Please verify your credentials.';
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
          data.error.details.forEach((d) => {
            if (d.field && d.message) {
              fieldErrors[d.field] = d.message;
            }
          });

          // If message is generic validation header, combine detail items
          if (
            data.error.details.length > 0 &&
            (!data.error?.message || data.error.message === 'Request payload validation failed.')
          ) {
            message = data.error.details.map((d) => d.message).join('. ');
          }
        }
      }

      throw new AuthApiError(message, response.status, code, fieldErrors);
    }

    // Persist JWT token if present in response
    const token =
      data.token ||
      data.accessToken ||
      data.data?.token ||
      data.data?.accessToken;

    if (token && typeof token === 'string') {
      localStorage.setItem('hired_auth_token', token);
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
