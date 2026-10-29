/**
 * Enterprise Logout Hook
 * File: useLogout.ts
 *
 * Adheres to SOLID Single Responsibility Principle and Dependency Inversion Principle.
 * Encapsulates the entire corporate logout workflow:
 * 1. Guards against duplicate submissions while a logout request is in-flight.
 * 2. Invokes the backend logout endpoint (POST /api/v1/company/auth/logout).
 * 3. Clears local credentials, auth state, and TanStack query cache.
 * 4. Navigates cleanly to the login page (replacing history state).
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { logoutCompanyApi } from '../services/authService';
import { ROUTES } from '../routes/paths';

export interface UseLogoutResult {
  logout: () => Promise<void>;
  isLoggingOut: boolean;
}

export function useLogout(): UseLogoutResult {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const performLogout = useCallback(async () => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    try {
      await logoutCompanyApi();
      queryClient.clear();
    } finally {
      setIsLoggingOut(false);
      navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [isLoggingOut, navigate, queryClient]);

  return {
    logout: performLogout,
    isLoggingOut,
  };
}

export default useLogout;
