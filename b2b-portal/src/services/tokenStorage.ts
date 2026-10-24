import type { CompanyDetails, CompanyUser } from '../store/useAuthStore';
import {
  defaultStorageProvider,
  defaultSessionStorageProvider,
  type IStorageProvider,
} from './storage/storageProvider';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'hired_auth_token',
  REFRESH_TOKEN: 'hired_refresh_token',
  USER_PROFILE: 'hired_user',
  COMPANY_DETAILS: 'hired_company',
  SETUP_TOKEN: 'hired_setup_token',
} as const;

let activeStorage: IStorageProvider = defaultStorageProvider;
let activeSessionStorage: IStorageProvider = defaultSessionStorageProvider;

/**
 * Configure an alternative storage provider (useful for testing or SSR).
 */
export function setStorageProvider(provider: IStorageProvider): void {
  activeStorage = provider;
}

export function setSessionStorageProvider(provider: IStorageProvider): void {
  activeSessionStorage = provider;
}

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

// Proactively sanitize stored session items safely without discarding company identity
try {
  const rawUser = activeStorage.getItem(STORAGE_KEYS.USER_PROFILE);
  if (rawUser) {
    const parsed = JSON.parse(rawUser);
    if (parsed && typeof parsed === 'object') {
      const companyName = parsed.companyName || parsed.name || '';
      activeStorage.setItem(
        STORAGE_KEYS.USER_PROFILE,
        JSON.stringify({
          ...parsed,
          name: parsed.name || companyName,
          companyName: companyName,
          email: parsed.email || '',
        })
      );
    }
  }
} catch {
  // Safe fallback
}

/**
 * Centralized, fault-tolerant token and session storage service.
 * Handles storage access with fallback and exception safety conforming to DIP.
 */
export const tokenStorage = {
  getAccessToken(): string | null {
    try {
      const token = activeStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setAccessToken(token: string): void {
    try {
      if (token && token.trim().length > 0) {
        activeStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save access token:', err);
    }
  },

  getRefreshToken(): string | null {
    try {
      const token = activeStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setRefreshToken(token: string): void {
    try {
      if (token && token.trim().length > 0) {
        activeStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save refresh token:', err);
    }
  },

  getUserProfile(): CompanyUser | null {
    try {
      const raw = activeStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const resolvedCompanyName =
        typeof parsed.companyName === 'string' && parsed.companyName.trim()
          ? parsed.companyName.trim()
          : typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : undefined;

      return {
        id: typeof parsed.id === 'string' ? parsed.id : undefined,
        email: typeof parsed.email === 'string' ? parsed.email : '',
        name: typeof parsed.name === 'string' ? parsed.name : '',
        companyName: resolvedCompanyName,
        role: typeof parsed.role === 'string' ? parsed.role : undefined,
      };
    } catch {
      return null;
    }
  },

  setUserProfile(user: CompanyUser): void {
    try {
      const companyName = user.companyName || user.name || '';
      const profileToStore = {
        id: user.id || '',
        name: user.name || companyName,
        companyName: companyName,
        email: user.email || '',
        role: user.role || '',
      };
      activeStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profileToStore));
    } catch (err) {
      console.warn('[tokenStorage] Unable to save user profile:', err);
    }
  },

  getCompanyDetails(): CompanyDetails | null {
    try {
      const raw = activeStorage.getItem(STORAGE_KEYS.COMPANY_DETAILS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            id: typeof parsed.id === 'string' ? parsed.id : '',
            companyName:
              typeof parsed.companyName === 'string'
                ? parsed.companyName
                : typeof parsed.name === 'string'
                ? parsed.name
                : '',
            contactEmail:
              typeof parsed.contactEmail === 'string'
                ? parsed.contactEmail
                : typeof parsed.email === 'string'
                ? parsed.email
                : '',
            isActive: parsed.isActive !== false,
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  },

  setCompanyDetails(company: CompanyDetails): void {
    try {
      if (company && typeof company === 'object') {
        activeStorage.setItem(
          STORAGE_KEYS.COMPANY_DETAILS,
          JSON.stringify({
            id: company.id || '',
            companyName: company.companyName || '',
            contactEmail: company.contactEmail || '',
            isActive: company.isActive !== false,
          })
        );
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save company details:', err);
    }
  },

  getSetupToken(): string | null {
    try {
      const token = activeSessionStorage.getItem(STORAGE_KEYS.SETUP_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setSetupToken(token: string): void {
    try {
      if (token && token.trim().length > 0) {
        activeSessionStorage.setItem(STORAGE_KEYS.SETUP_TOKEN, token.trim());
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save setup token:', err);
    }
  },

  clearSetupToken(): void {
    try {
      activeSessionStorage.removeItem(STORAGE_KEYS.SETUP_TOKEN);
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
      activeStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      activeStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      activeStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
      activeStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);
      activeSessionStorage.removeItem(STORAGE_KEYS.SETUP_TOKEN);
    } catch (err) {
      console.warn('[tokenStorage] Error clearing auth storage keys:', err);
    }
  },

  /**
   * Checks if stored access token is expired according to JWT exp claim.
   */
  isAccessTokenExpired(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return true;
    }
    return isJwtExpired(token);
  },

  /**
   * Verifies if any session markers (token or user profile) exist in storage.
   */
  hasSession(): boolean {
    return Boolean(this.getAccessToken() || this.getUserProfile());
  },

  /**
   * Verifies if an active, non-expired authentication token is available.
   */
  hasValidActiveToken(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return false;
    }

    if (isJwtExpired(token)) {
      return false;
    }

    return true;
  },
};

export default tokenStorage;
