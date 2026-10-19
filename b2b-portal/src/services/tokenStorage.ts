import type { CompanyDetails, CompanyUser } from '../store/useAuthStore';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'hired_auth_token',
  REFRESH_TOKEN: 'hired_refresh_token',
  USER_PROFILE: 'hired_user',
  COMPANY_DETAILS: 'hired_company',
  SETUP_TOKEN: 'hired_setup_token',
} as const;

/**
 * Safely decodes a JWT token payload to inspect claims or expiration.
 * Does not verify signature (signature verification is server-side).
 */
export function decodeJwtPayload<T = Record<string, unknown>>(token: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    return JSON.parse(jsonPayload) as T;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string): boolean {
  try {
    const parsed = decodeJwtPayload<{ exp?: number }>(token);
    if (parsed && typeof parsed.exp === 'number') {
      const nowInSeconds = Math.floor(Date.now() / 1000);
      // Give a 10 second clock-skew buffer
      return parsed.exp <= nowInSeconds + 10;
    }

    return false;
  } catch {
    // If decoding fails, do not assume expired unless unusable
    return false;
  }
}

// Proactively purge unneeded keys and sanitize hired_user to contain strictly name and email
if (typeof window !== 'undefined') {
  try {
    // 1. Permanently remove hired_company (address, phone, passkeys, splits, etc. are not stored)
    localStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);

    // 2. Sanitize hired_user so only name and email exist
    const rawUser = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed && typeof parsed === 'object') {
        localStorage.setItem(
          STORAGE_KEYS.USER_PROFILE,
          JSON.stringify({
            name: parsed.name || parsed.companyName || '',
            email: parsed.email || '',
          })
        );
      }
    }
  } catch {
    // Safe fallback
  }
}

/**
 * Centralized, fault-tolerant token and session storage service.
 * Handles localStorage and sessionStorage access with fallback and exception safety.
 */
export const tokenStorage = {
  getAccessToken(): string | null {
    try {
      if (typeof window === 'undefined') return null;
      const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setAccessToken(token: string): void {
    try {
      if (typeof window === 'undefined') return;
      if (token && token.trim().length > 0) {
        localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save access token to localStorage:', err);
    }
  },

  getRefreshToken(): string | null {
    try {
      if (typeof window === 'undefined') return null;
      const token = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setRefreshToken(token: string): void {
    try {
      if (typeof window === 'undefined') return;
      if (token && token.trim().length > 0) {
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save refresh token to localStorage:', err);
    }
  },

  getUserProfile(): CompanyUser | null {
    try {
      if (typeof window === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        email: typeof parsed.email === 'string' ? parsed.email : '',
        name: typeof parsed.name === 'string' ? parsed.name : '',
      };
    } catch {
      return null;
    }
  },

  setUserProfile(user: CompanyUser): void {
    try {
      if (typeof window === 'undefined') return;
      // Strictly store only name and email in localStorage - all other attributes are excluded
      const minimalUser = {
        name: user.name || user.companyName || '',
        email: user.email || '',
      };
      localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(minimalUser));
    } catch (err) {
      console.warn('[tokenStorage] Unable to save user profile to localStorage:', err);
    }
  },

  getCompanyDetails(): CompanyDetails | null {
    // Company details are queried via API and kept in memory, not stored in localStorage
    return null;
  },

  setCompanyDetails(_company: CompanyDetails): void {
    // Explicitly purge from localStorage to prevent storing unneeded company attributes
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);
      }
    } catch {
      // Ignore
    }
  },

  getSetupToken(): string | null {
    try {
      if (typeof window === 'undefined') return null;
      const token = sessionStorage.getItem(STORAGE_KEYS.SETUP_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setSetupToken(token: string): void {
    try {
      if (typeof window === 'undefined') return;
      if (token && token.trim().length > 0) {
        sessionStorage.setItem(STORAGE_KEYS.SETUP_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save setup token to sessionStorage:', err);
    }
  },

  clearSetupToken(): void {
    try {
      if (typeof window === 'undefined') return;
      sessionStorage.removeItem(STORAGE_KEYS.SETUP_TOKEN);
    } catch {
      // Ignore
    }
  },

  /**
   * Clears all session tokens and cached user/company data from storage.
   * Invoked upon logout, token expiration, or authentication failure.
   */
  clearAll(): void {
    try {
      if (typeof window === 'undefined') return;
      localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
      localStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);
      sessionStorage.removeItem(STORAGE_KEYS.SETUP_TOKEN);
    } catch (err) {
      console.warn('[tokenStorage] Error clearing auth storage keys:', err);
    }
  },

  /**
   * Verifies if an active, non-expired authentication token is available.
   * If an existing token is found to be expired, all keys are automatically purged.
   */
  hasValidActiveToken(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return false;
    }

    if (isJwtExpired(token)) {
      console.warn('[tokenStorage] Stored access token has expired. Purging session.');
      this.clearAll();
      return false;
    }

    return true;
  },
};

export default tokenStorage;
