import { resolveCompanyName } from '../utils/companyName';
import type { CompanyDetails, CompanyUser } from '../store/useAuthStore';
import {
  defaultStorageProvider,
  defaultSessionStorageProvider,
  type IStorageProvider,
} from './storage/storageProvider';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'hired_auth_token',
  TOKEN_EXPIRY: 'hired_token_expiry',
  USER_PROFILE: 'hired_user',
  COMPANY_DETAILS: 'hired_company',
  SETUP_TOKEN: 'hired_setup_token',
  EXPLICIT_LOGOUT: 'hired_explicit_logout',
  SESSION_ACTIVE: '__hired_company_session_active',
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
 * Checks if the user has explicitly signed out.
 * When true, automatic background session restoration is suppressed.
 */
export function isExplicitlyLoggedOut(): boolean {
  try {
    return activeStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true';
  } catch {
    return false;
  }
}

/**
 * Sets or clears the explicit logout tombstone marker.
 */
export function setExplicitLogout(loggedOut: boolean): void {
  try {
    if (loggedOut) {
      activeStorage.setItem(STORAGE_KEYS.EXPLICIT_LOGOUT, 'true');
      activeStorage.removeItem(STORAGE_KEYS.SESSION_ACTIVE);
      activeStorage.removeItem('hired_session_active');
    } else {
      activeStorage.removeItem(STORAGE_KEYS.EXPLICIT_LOGOUT);
    }
  } catch {
    // Ignore quota or restricted context errors
  }
}

/**
 * Indicates whether any session marker exists in client storage.
 */
export function hasActiveSessionIndicator(): boolean {
  if (isExplicitlyLoggedOut()) {
    return false;
  }
  try {
    const hasActiveFlag =
      activeStorage.getItem(STORAGE_KEYS.SESSION_ACTIVE) === 'true' ||
      activeStorage.getItem('hired_session_active') === 'true';
    const hasCompany = Boolean(activeStorage.getItem(STORAGE_KEYS.COMPANY_DETAILS));
    const hasUser = Boolean(activeStorage.getItem(STORAGE_KEYS.USER_PROFILE));
    const hasToken = Boolean(activeStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN));
    return hasActiveFlag || hasCompany || hasUser || hasToken;
  } catch {
    return false;
  }
}

/**
 * Sets session active indicator marker.
 */
export function setSessionActive(active: boolean): void {
  try {
    if (active) {
      activeStorage.setItem(STORAGE_KEYS.SESSION_ACTIVE, 'true');
      activeStorage.removeItem(STORAGE_KEYS.EXPLICIT_LOGOUT);
    } else {
      activeStorage.removeItem(STORAGE_KEYS.SESSION_ACTIVE);
      activeStorage.removeItem('hired_session_active');
    }
  } catch {
    // Ignore
  }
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

export function getJwtExpiry(token: string): number | null {
  try {
    const parsed = decodeJwtPayload<{ exp?: number }>(token);
    return parsed && typeof parsed.exp === 'number' ? parsed.exp : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string): boolean {
  try {
    const exp = getJwtExpiry(token);
    if (typeof exp === 'number') {
      const nowInSeconds = Math.floor(Date.now() / 1000);
      // Give a 10 second clock-skew buffer
      return exp <= nowInSeconds + 10;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Centralized, fault-tolerant token and session storage service.
 * Handles storage access with fallback and exception safety conforming to DIP.
 * NOTE: Refresh tokens are HttpOnly cookies and MUST NEVER be stored in frontend storage.
 */
export const tokenStorage = {
  getAccessToken(): string | null {
    try {
      if (isExplicitlyLoggedOut()) return null;
      const token = activeStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      return token && token.trim().length > 0 ? token.trim() : null;
    } catch {
      return null;
    }
  },

  setAccessToken(token: string, expiresIn?: number): void {
    try {
      if (token && token.trim().length > 0) {
        activeStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token.trim());
        setExplicitLogout(false);
        setSessionActive(true);

        if (typeof expiresIn === 'number' && expiresIn > 0) {
          const expiresAt = Date.now() + expiresIn * 1000;
          activeStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, String(expiresAt));
        } else {
          const jwtExp = getJwtExpiry(token);
          if (jwtExp) {
            activeStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, String(jwtExp * 1000));
          } else {
            activeStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
          }
        }
      }
    } catch (err) {
      console.warn('[tokenStorage] Unable to save access token:', err);
    }
  },

  getTokenExpiry(): number | null {
    try {
      const raw = activeStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  },

  getUserProfile(): CompanyUser | null {
    try {
      if (isExplicitlyLoggedOut()) return null;
      const raw = activeStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;

      const rawCompName =
        typeof parsed.companyName === 'string' && parsed.companyName.trim()
          ? parsed.companyName
          : typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name
          : undefined;

      const resolvedCompanyName = rawCompName ? resolveCompanyName(rawCompName) : undefined;

      return {
        id: typeof parsed.id === 'string' ? parsed.id : undefined,
        email: typeof parsed.email === 'string' ? parsed.email : '',
        name: typeof parsed.name === 'string' ? parsed.name : (resolvedCompanyName || ''),
        companyName: resolvedCompanyName,
        role: typeof parsed.role === 'string' ? parsed.role : undefined,
      };
    } catch {
      return null;
    }
  },

  setUserProfile(user: CompanyUser | null): void {
    try {
      if (!user) {
        activeStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
        return;
      }
      const companyName = user.companyName ? resolveCompanyName(user.companyName) : user.name || '';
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
      if (isExplicitlyLoggedOut()) return null;
      const raw = activeStorage.getItem(STORAGE_KEYS.COMPANY_DETAILS);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;

      const rawCompName =
        typeof parsed.companyName === 'string'
          ? parsed.companyName
          : typeof parsed.name === 'string'
          ? parsed.name
          : '';

      return {
        id: typeof parsed.id === 'string' ? parsed.id : '',
        companyName: resolveCompanyName(rawCompName),
        contactEmail:
          typeof parsed.contactEmail === 'string'
            ? parsed.contactEmail
            : typeof parsed.email === 'string'
            ? parsed.email
            : '',
        isActive: parsed.isActive !== false,
      };
    } catch {
      return null;
    }
  },

  setCompanyDetails(company: CompanyDetails | null): void {
    try {
      if (!company) {
        activeStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);
        return;
      }
      if (typeof company === 'object') {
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
   * Silently cleans up any legacy refresh token strings if encountered.
   */
  clearAll(): void {
    try {
      activeStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      activeStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
      activeStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
      activeStorage.removeItem(STORAGE_KEYS.COMPANY_DETAILS);
      activeStorage.removeItem(STORAGE_KEYS.SESSION_ACTIVE);
      activeStorage.removeItem('hired_session_active');
      activeSessionStorage.removeItem(STORAGE_KEYS.SETUP_TOKEN);

      // Clean legacy refresh token storage if present
      activeStorage.removeItem('hired_refresh_token');
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('hired_refresh_token');
        window.localStorage.removeItem('refreshToken');
      }
    } catch (err) {
      console.warn('[tokenStorage] Error clearing auth storage keys:', err);
    }
  },

  /**
   * Checks if stored access token is expired according to stored expiry or JWT exp claim.
   */
  isAccessTokenExpired(tokenOverride?: string): boolean {
    const token = tokenOverride || this.getAccessToken();
    if (!token) {
      return true;
    }

    const expiresAt = this.getTokenExpiry();
    if (typeof expiresAt === 'number' && !isNaN(expiresAt) && expiresAt > 0) {
      if (Date.now() < expiresAt) {
        return false;
      }
      // Clock skew verification against token claim
      const jwtExp = getJwtExpiry(token);
      if (typeof jwtExp === 'number' && jwtExp > 0) {
        return Date.now() >= jwtExp * 1000;
      }
      return true;
    }

    return isJwtExpired(token);
  },

  /**
   * Verifies if any session markers exist in storage.
   */
  hasSession(): boolean {
    return hasActiveSessionIndicator();
  },

  /**
   * Verifies if an active, non-expired authentication token is available.
   */
  hasValidActiveToken(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return false;
    }

    if (this.isAccessTokenExpired(token)) {
      return false;
    }

    return true;
  },
};

export default tokenStorage;
