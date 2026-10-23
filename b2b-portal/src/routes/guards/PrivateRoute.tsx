import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import { tokenStorage } from '../../services/tokenStorage';
import { getCompanyProfileApi, notifySessionExpired } from '../../services/authService';
import { QUERY_KEYS } from '../../config/queryKeys';
import { ROUTES } from '../paths';
import type { PrivateRouteProps } from '../types';

/**
 * PrivateRoute Guard
 * 
 * Protects enterprise dashboard routes. If the corporate user is not authenticated
 * or does not hold an active, valid token in storage, redirects them to the login page
 * while preserving their attempted location in history state (for seamless redirect after login).
 * 
 * In addition to client-side token validity, actively validates the live session
 * against GET /api/v1/company/auth/me. If the session has expired or the endpoint returns
 * an error, warns the user ("Session finished - please login again") and resets the session.
 */
export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = ROUTES.LOGIN,
  allowedRoles,
}) => {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const checkAuthValidity = useAuthStore((state) => state.checkAuthValidity);

  // Directly verify active token presence and expiration in storage
  const hasActiveToken = tokenStorage.hasValidActiveToken();
  const isAuthorized = isAuthenticated && hasActiveToken;

  useEffect(() => {
    // If store thinks user is authenticated but token is missing or expired, warn and sync store
    if (!hasActiveToken && isAuthenticated) {
      notifySessionExpired('Session finished - please login again');
      checkAuthValidity();
    }
  }, [hasActiveToken, isAuthenticated, checkAuthValidity]);

  // Live server-side validation against GET /api/v1/company/auth/me
  useQuery({
    queryKey: QUERY_KEYS.profile.byToken(accessToken),
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(isAuthorized && accessToken),
    retry: false,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  if (!isAuthorized) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Optional role-based access control
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user?.role?.toLowerCase() || '';
    const hasRequiredRole = allowedRoles.some(
      (role) => role.toLowerCase() === userRole
    );

    if (!hasRequiredRole) {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
  }

  return children ? <>{children}</> : <Outlet />;
};

export default PrivateRoute;
