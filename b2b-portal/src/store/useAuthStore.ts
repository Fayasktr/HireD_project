import { create } from 'zustand';
import { tokenStorage } from '../services/tokenStorage';
import { resolveCompanyName } from '../utils/companyName';

export interface CompanyUser {
  id?: string;
  email: string;
  name?: string;
  companyName?: string;
  role?: string;
  isActive?: boolean;
}

export interface CompanyDetails {
  id: string;
  companyName: string;
  contactEmail: string;
  isActive?: boolean;
}

interface SetupSessionPayload {
  setupToken: string;
  tempPassword?: string;
  email?: string;
  company?: CompanyDetails;
}

interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  setupToken: string | null;
  tempPassword: string | null;
  user: CompanyUser | null;
  company: CompanyDetails | null;

  // Actions
  login: (
    user: CompanyUser,
    accessToken?: string,
    company?: CompanyDetails,
    refreshToken?: string
  ) => void;
  setSetupSession: (payload: SetupSessionPayload) => void;
  clearSetupSession: () => void;
  setAccessToken: (accessToken: string) => void;
  logout: () => void;
  checkAuthValidity: () => boolean;
  syncFromStorage: () => void;
}

// Rehydrate state synchronously from storage to guarantee zero-flash on refresh
const initialHasActiveToken = tokenStorage.hasValidActiveToken();
const initialAccessToken = initialHasActiveToken ? tokenStorage.getAccessToken() : null;
const initialSetupToken = tokenStorage.getSetupToken();
const initialStoredUser = initialHasActiveToken ? tokenStorage.getUserProfile() : null;
const initialStoredCompany = initialHasActiveToken ? tokenStorage.getCompanyDetails() : null;

const initialUser: CompanyUser | null = initialStoredUser
  ? {
      ...initialStoredUser,
      companyName: resolveCompanyName(
        initialStoredUser.companyName || initialStoredCompany?.companyName
      ),
    }
  : null;

const initialCompany: CompanyDetails | null = initialStoredCompany
  ? {
      ...initialStoredCompany,
      companyName: resolveCompanyName(initialStoredCompany.companyName),
    }
  : null;

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: initialHasActiveToken,
  accessToken: initialAccessToken,
  setupToken: initialSetupToken,
  tempPassword: null,
  user: initialUser,
  company: initialCompany,

  login: (user, accessToken, company, refreshToken) => {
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
    if (refreshToken) {
      tokenStorage.setRefreshToken(refreshToken);
    }
    tokenStorage.setUserProfile(safeUser);
    if (safeCompany) {
      tokenStorage.setCompanyDetails(safeCompany);
    }
    tokenStorage.clearSetupToken();

    set({
      isAuthenticated: true,
      accessToken: accessToken || tokenStorage.getAccessToken(),
      user: safeUser,
      company: safeCompany,
      setupToken: null,
      tempPassword: null,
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

  setAccessToken: (accessToken: string) => {
    tokenStorage.setAccessToken(accessToken);
    set({
      accessToken,
      isAuthenticated: true,
    });
  },

  logout: () => {
    tokenStorage.clearAll();
    set({
      isAuthenticated: false,
      accessToken: null,
      setupToken: null,
      tempPassword: null,
      user: null,
      company: null,
    });
  },

  checkAuthValidity: () => {
    const isValid = tokenStorage.hasValidActiveToken();
    if (!isValid && get().isAuthenticated) {
      get().logout();
      return false;
    }
    return isValid;
  },

  syncFromStorage: () => {
    const hasValidToken = tokenStorage.hasValidActiveToken();
    if (!hasValidToken) {
      set({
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

    const userWithResolvedCompany: CompanyUser | null = storedUser
      ? {
          ...storedUser,
          companyName: resolveCompanyName(
            storedUser.companyName || storedCompany?.companyName
          ),
        }
      : null;

    set({
      isAuthenticated: true,
      accessToken: token,
      user: userWithResolvedCompany,
      company: storedCompany,
      setupToken: tokenStorage.getSetupToken(),
    });
  },
}));

// Cross-tab synchronization: If a user signs out in another tab, sync state immediately
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === 'hired_auth_token' ||
      event.key === 'hired_user' ||
      event.key === null
    ) {
      useAuthStore.getState().syncFromStorage();
    }
  });
}

export default useAuthStore;
