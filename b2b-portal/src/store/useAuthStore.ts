import { create } from 'zustand';
import {
  tokenStorage,
  isExplicitlyLoggedOut,
  setExplicitLogout,
  setSessionActive,
  hasActiveSessionIndicator,
} from '../services/tokenStorage';
import { resolveCompanyName } from '../utils/companyName';
import { deactivateCompanyDeviceTokenApi } from '../services/notificationService';

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface CompanyUser {
  id?: string;
  email: string;
  name?: string;
  companyName?: string;
  role?: string;
  isActive?: boolean;
}

export interface CompanyRegionSummary {
  id: string;
  name: string;
  code: string;
}

export interface CompanyDetails {
  id: string;
  companyName: string;
  contactEmail: string;
  isActive?: boolean;
  regions?: CompanyRegionSummary[];
}

export interface SetupSessionPayload {
  setupToken: string;
  tempPassword?: string;
  email?: string;
  company?: CompanyDetails;
}

export interface SessionPayload {
  accessToken: string;
  expiresIn?: number;
  user?: CompanyUser | null;
  company?: CompanyDetails | null;
}

export interface AuthState {
  status: AuthStatus;
  isAuthenticated: boolean;
  accessToken: string | null;
  setupToken: string | null;
  tempPassword: string | null;
  user: CompanyUser | null;
  company: CompanyDetails | null;
  sessionExpired: boolean;
  sessionExpiredWarning: boolean;
  expirationWarningMessage: string | null;
  accountSuspended: boolean;
  accountSuspendedReason: string | null;
  accountSuspendedMessage: string | null;

  // Actions
  setSession: (session: SessionPayload) => void;
  login: (
    user: CompanyUser,
    accessToken?: string,
    company?: CompanyDetails,
    _refreshToken?: string
  ) => void;
  setSetupSession: (payload: SetupSessionPayload) => void;
  clearSetupSession: () => void;
  setAccessToken: (accessToken: string, expiresIn?: number) => void;
  setUser: (user: CompanyUser | null) => void;
  setCompany: (company: CompanyDetails | null) => void;
  setStatus: (status: AuthStatus) => void;
  setSessionExpired: (expired: boolean) => void;
  setSessionExpiredWarning: (warning: boolean, message?: string | null) => void;
  setAccountSuspended: (suspended: boolean, reasonOrMessage?: string | null) => void;
  clearSession: () => void;
  logout: () => void;
  checkAuthValidity: () => boolean;
  syncFromStorage: () => void;
}

let authEpoch = 0;
let activeRestorePromise: Promise<void> | null = null;

export function getAuthEpoch(): number {
  return authEpoch;
}

export function invalidateAuthEpoch(): void {
  authEpoch++;
}

export function setActiveRestorePromise(promise: Promise<void> | null): void {
  activeRestorePromise = promise;
}

export function getActiveRestorePromise(): Promise<void> | null {
  return activeRestorePromise;
}

export function getInitialAuthStatus(): AuthStatus {
  if (isExplicitlyLoggedOut()) {
    return 'unauthenticated';
  }
  const token = tokenStorage.getAccessToken();
  if (token) {
    return 'checking';
  }
  if (hasActiveSessionIndicator()) {
    return 'checking';
  }
  return 'unauthenticated';
}

export function extractMinimalCompany(
  company: CompanyDetails | null | undefined
): CompanyDetails | null {
  if (!company || (!company.id && !company.companyName)) return null;
  return {
    id: String(company.id || ''),
    companyName: resolveCompanyName(company.companyName),
    contactEmail: String(company.contactEmail || ''),
    isActive: company.isActive !== false,
  };
}

export function extractMinimalUser(user: CompanyUser | null | undefined): CompanyUser | null {
  if (!user || (!user.id && !user.email)) return null;
  return {
    id: user.id ? String(user.id) : undefined,
    email: String(user.email || ''),
    name: String(user.name || ''),
    companyName: user.companyName ? resolveCompanyName(user.companyName) : undefined,
    role: user.role,
    isActive: user.isActive !== false,
  };
}

// Provisional initial rehydration for zero-flash UI while status remains 'checking'
const initialAccessToken = !isExplicitlyLoggedOut() ? tokenStorage.getAccessToken() : null;
const initialStoredUser = !isExplicitlyLoggedOut() ? tokenStorage.getUserProfile() : null;
const initialStoredCompany = !isExplicitlyLoggedOut() ? tokenStorage.getCompanyDetails() : null;
const initialStatus = getInitialAuthStatus();

export const useAuthStore = create<AuthState>((set, get) => ({
  status: initialStatus,
  // NEVER initialize isAuthenticated to true solely from localStorage tokens.
  // Must be verified via GET /me or refresh before transitioning to authenticated.
  isAuthenticated: false,
  accessToken: initialAccessToken,
  setupToken: tokenStorage.getSetupToken(),
  tempPassword: null,
  user: extractMinimalUser(initialStoredUser),
  company: extractMinimalCompany(initialStoredCompany),
  sessionExpired: false,
  sessionExpiredWarning: false,
  expirationWarningMessage: null,
  accountSuspended: false,
  accountSuspendedReason: null,
  accountSuspendedMessage: null,

  setSession: ({ accessToken, expiresIn, user, company }) => {
    const safeCompany = extractMinimalCompany(company);
    const safeUser = extractMinimalUser(user);

    tokenStorage.setAccessToken(accessToken, expiresIn);
    if (safeUser) tokenStorage.setUserProfile(safeUser);
    if (safeCompany) tokenStorage.setCompanyDetails(safeCompany);
    tokenStorage.clearSetupToken();
    setSessionActive(true);
    setExplicitLogout(false);

    set({
      status: 'authenticated',
      isAuthenticated: true,
      accessToken,
      user: safeUser || get().user,
      company: safeCompany || get().company,
      setupToken: null,
      tempPassword: null,
      sessionExpired: false,
      sessionExpiredWarning: false,
      expirationWarningMessage: null,
      accountSuspended: false,
      accountSuspendedReason: null,
      accountSuspendedMessage: null,
    });
  },

  login: (user, accessToken, company) => {
    const resolvedCompName = resolveCompanyName(
      company?.companyName || user.companyName
    );

    const safeUser: CompanyUser = {
      ...user,
      companyName: resolvedCompName,
    };

    const safeCompany: CompanyDetails | null = company
      ? {
          ...company,
          companyName: resolvedCompName,
        }
      : null;

    if (accessToken) {
      tokenStorage.setAccessToken(accessToken);
    }
    tokenStorage.setUserProfile(safeUser);
    if (safeCompany) {
      tokenStorage.setCompanyDetails(safeCompany);
    }
    tokenStorage.clearSetupToken();
    setSessionActive(true);
    setExplicitLogout(false);

    set({
      status: 'authenticated',
      isAuthenticated: true,
      accessToken: accessToken || tokenStorage.getAccessToken(),
      user: safeUser,
      company: safeCompany,
      setupToken: null,
      tempPassword: null,
      sessionExpired: false,
      sessionExpiredWarning: false,
      expirationWarningMessage: null,
      accountSuspended: false,
      accountSuspendedReason: null,
      accountSuspendedMessage: null,
    });
  },

  setSetupSession: ({ setupToken, tempPassword, email, company }) => {
    tokenStorage.setSetupToken(setupToken);

    const syntheticUser: CompanyUser | null = email
      ? { email, companyName: company?.companyName }
      : null;

    if (company) {
      tokenStorage.setCompanyDetails(company);
    }

    set({
      setupToken,
      tempPassword: tempPassword || null,
      company: company || null,
      user: syntheticUser,
    });
  },

  clearSetupSession: () => {
    tokenStorage.clearSetupToken();
    set({
      setupToken: null,
      tempPassword: null,
    });
  },

  setAccessToken: (accessToken: string, expiresIn?: number) => {
    tokenStorage.setAccessToken(accessToken, expiresIn);
    set({
      accessToken,
      status: 'authenticated',
      isAuthenticated: true,
      sessionExpired: false,
      sessionExpiredWarning: false,
      expirationWarningMessage: null,
      accountSuspended: false,
      accountSuspendedReason: null,
      accountSuspendedMessage: null,
    });
  },

  setUser: (user: CompanyUser | null) => {
    const safeUser = extractMinimalUser(user);
    tokenStorage.setUserProfile(safeUser);
    set({ user: safeUser });
  },

  setCompany: (company: CompanyDetails | null) => {
    const safeCompany = extractMinimalCompany(company);
    tokenStorage.setCompanyDetails(safeCompany);
    set({ company: safeCompany });
  },

  setStatus: (status: AuthStatus) => {
    set({
      status,
      isAuthenticated: status === 'authenticated',
    });
  },

  setSessionExpired: (expired: boolean) => {
    set({ sessionExpired: expired });
  },

  setSessionExpiredWarning: (warning: boolean, message?: string | null) => {
    set({
      sessionExpiredWarning: warning,
      expirationWarningMessage: warning ? message ?? null : null,
    });
  },

  setAccountSuspended: (suspended: boolean, reasonOrMessage?: string | null) => {
    set({
      accountSuspended: suspended,
      accountSuspendedReason: suspended ? reasonOrMessage ?? null : null,
      accountSuspendedMessage: suspended ? reasonOrMessage ?? null : null,
    });
  },

  clearSession: () => {
    invalidateAuthEpoch();
    setSessionActive(false);
    tokenStorage.clearAll();

    set({
      status: 'unauthenticated',
      isAuthenticated: false,
      accessToken: null,
      user: null,
      company: null,
      sessionExpiredWarning: false,
      expirationWarningMessage: null,
    });
  },

  logout: () => {
    try {
      const fcmToken = localStorage.getItem('b2b_fcm_token');
      if (fcmToken) {
        localStorage.removeItem('b2b_fcm_token');
        void deactivateCompanyDeviceTokenApi(fcmToken).catch(() => {});
      }
    } catch {
      // Ignore storage errors
    }
    setExplicitLogout(true);
    get().clearSession();
  },

  checkAuthValidity: () => {
    const isValid = tokenStorage.hasValidActiveToken();
    if (!isValid && get().isAuthenticated) {
      get().clearSession();
      return false;
    }
    return isValid;
  },

  syncFromStorage: () => {
    if (isExplicitlyLoggedOut()) {
      get().clearSession();
      return;
    }

    const hasValidToken = tokenStorage.hasValidActiveToken();
    if (!hasValidToken && !hasActiveSessionIndicator()) {
      set({
        status: 'unauthenticated',
        isAuthenticated: false,
        accessToken: null,
        user: null,
        company: null,
        setupToken: tokenStorage.getSetupToken(),
      });
      return;
    }

    const token = tokenStorage.getAccessToken();
    const storedUser = tokenStorage.getUserProfile();
    const storedCompany = tokenStorage.getCompanyDetails();

    set({
      accessToken: token,
      user: extractMinimalUser(storedUser),
      company: extractMinimalCompany(storedCompany),
      setupToken: tokenStorage.getSetupToken(),
    });
  },
}));

// Selectors
export const selectAuthStatus = (state: AuthState) => state.status;
export const selectIsAuthenticated = (state: AuthState) =>
  state.status === 'authenticated' && Boolean(state.accessToken);
export const selectSessionExpired = (state: AuthState) => state.sessionExpired;
export const selectSessionExpiredWarning = (state: AuthState) => state.sessionExpiredWarning;
export const selectAccountSuspended = (state: AuthState) => state.accountSuspended;
export const selectAccountSuspendedMessage = (state: AuthState) => state.accountSuspendedMessage;

// Cross-tab synchronization
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === 'hired_auth_token' ||
      event.key === 'hired_user' ||
      event.key === 'hired_explicit_logout' ||
      event.key === null
    ) {
      useAuthStore.getState().syncFromStorage();
    }
  });
}

export default useAuthStore;
