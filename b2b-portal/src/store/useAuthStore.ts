import { create } from 'zustand';
import { tokenStorage, decodeJwtPayload } from '../services/tokenStorage';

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

// Read user from storage or fallback to token claims
let initialUser: CompanyUser | null = initialStoredUser;
if (!initialUser && initialAccessToken) {
  const jwtClaims = decodeJwtPayload<{
    email?: string;
    role?: string;
    sub?: string;
    id?: string;
    name?: string;
    companyName?: string;
  }>(initialAccessToken);

  if (jwtClaims?.email) {
    initialUser = {
      email: jwtClaims.email,
      name: jwtClaims.name || jwtClaims.companyName || '',
      companyName: jwtClaims.companyName || jwtClaims.name,
    };
  }
}

if (initialUser && !initialUser.companyName && initialStoredCompany?.companyName) {
  initialUser.companyName = initialStoredCompany.companyName;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: initialHasActiveToken,
  accessToken: initialAccessToken,
  setupToken: initialSetupToken,
  tempPassword: null,
  user: initialUser,
  company: initialStoredCompany,

  login: (user, accessToken, company, refreshToken) => {
    if (accessToken) {
      tokenStorage.setAccessToken(accessToken);
    }
    if (refreshToken) {
      tokenStorage.setRefreshToken(refreshToken);
    }
    tokenStorage.setUserProfile(user);
    if (company) {
      tokenStorage.setCompanyDetails(company);
    }
    tokenStorage.clearSetupToken();

    set({
      isAuthenticated: true,
      accessToken: accessToken || tokenStorage.getAccessToken(),
      user,
      company: company || null,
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
    let userFromToken: CompanyUser | null = get().user;
    if (!userFromToken && token) {
      const claims = decodeJwtPayload<{
        email?: string;
        role?: string;
        sub?: string;
        id?: string;
        name?: string;
        companyName?: string;
      }>(token);

      if (claims?.email) {
        userFromToken = {
          id: claims.sub || claims.id,
          email: claims.email,
          name: claims.name,
          role: claims.role,
          companyName: claims.companyName,
        };
      }
    }

    const storedCompany = tokenStorage.getCompanyDetails();
    if (userFromToken && !userFromToken.companyName && storedCompany?.companyName) {
      userFromToken.companyName = storedCompany.companyName;
    }

    set({
      isAuthenticated: true,
      accessToken: token,
      user: userFromToken,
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
