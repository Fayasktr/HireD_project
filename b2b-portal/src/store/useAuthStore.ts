import { create } from 'zustand';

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
  login: (
    user: CompanyUser,
    accessToken?: string,
    company?: CompanyDetails
  ) => void;
  setSetupSession: (payload: SetupSessionPayload) => void;
  clearSetupSession: () => void;
  logout: () => void;
}

const getStoredAccessToken = (): string | null => {
  try {
    return localStorage.getItem('hired_auth_token');
  } catch {
    return null;
  }
};

const getStoredSetupToken = (): string | null => {
  try {
    return sessionStorage.getItem('hired_setup_token');
  } catch {
    return null;
  }
};

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: Boolean(getStoredAccessToken()),
  accessToken: getStoredAccessToken(),
  setupToken: getStoredSetupToken(),
  tempPassword: null,
  user: null,
  company: null,

  login: (user, accessToken, company) => {
    if (accessToken) {
      try {
        localStorage.setItem('hired_auth_token', accessToken);
      } catch {
        // Ignore storage access errors
      }
    }
    set({
      isAuthenticated: true,
      accessToken: accessToken || null,
      user,
      company: company || null,
      setupToken: null,
      tempPassword: null,
    });
  },

  setSetupSession: ({ setupToken, tempPassword, email, company }) => {
    try {
      sessionStorage.setItem('hired_setup_token', setupToken);
    } catch {
      // Ignore storage access errors
    }
    set({
      setupToken,
      tempPassword: tempPassword || null,
      company: company || null,
      user: email ? { email, companyName: company?.companyName } : null,
    });
  },

  clearSetupSession: () => {
    try {
      sessionStorage.removeItem('hired_setup_token');
    } catch {
      // Ignore storage access errors
    }
    set({
      setupToken: null,
      tempPassword: null,
    });
  },

  logout: () => {
    try {
      localStorage.removeItem('hired_auth_token');
      sessionStorage.removeItem('hired_setup_token');
    } catch {
      // Ignore storage access errors
    }
    set({
      isAuthenticated: false,
      accessToken: null,
      setupToken: null,
      tempPassword: null,
      user: null,
      company: null,
    });
  },
}));

export default useAuthStore;

