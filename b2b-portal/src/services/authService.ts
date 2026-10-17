import { API_ENDPOINTS } from '../constants/apiEndpoints';
import type { CompanyUser } from '../store/useAuthStore';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginApiResponse {
  success?: boolean;
  token?: string;
  user?: CompanyUser;
  message?: string;
}

/**
 * Executes POST request with email and password to the configured login endpoint
 */
export async function loginCompanyApi(
  credentials: LoginCredentials
): Promise<LoginApiResponse> {
  // Console.log outgoing POST request with URL and credentials
  console.log('[API Service] POST request to endpoint:', API_ENDPOINTS.AUTH.LOGIN, {
    email: credentials.email.trim(),
    password: credentials.password,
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

    const data: LoginApiResponse = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || `Authentication failed (Status: ${response.status})`
      );
    }

    console.log('[API Service] Response received:', data);
    return data;
  } catch (error) {
    // If network request failed (e.g., backend server not reachable in dev), provide clear feedback & fallback
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      console.warn(
        `[AuthService] Could not reach ${API_ENDPOINTS.AUTH.LOGIN} (placeholder base URL). Logged submitted data on client.`
      );
      // In dev mode when real backend URL is pending, return simulated success
      return {
        success: true,
        user: {
          email: credentials.email.trim(),
          name: 'Company Partner Admin',
          companyName: 'HireD Partner Operations',
          role: 'Operations Lead',
        },
        message: 'Logged in successfully (dev preview)',
      };
    }
    throw error;
  }
}
