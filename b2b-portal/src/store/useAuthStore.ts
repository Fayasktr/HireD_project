import { create } from 'zustand';

export interface CompanyUser {
  email: string;
  name?: string;
  companyName?: string;
  role?: string;
}

interface AuthState {
  isAuthenticated: boolean;
  user: CompanyUser | null;
  login: (user: CompanyUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  user: null,
  login: (user) => set({ isAuthenticated: true, user }),
  logout: () => set({ isAuthenticated: false, user: null }),
}));

export default useAuthStore;
