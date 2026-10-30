import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import { tokenStorage } from '../../services/tokenStorage';
import { getCompanyProfileApi, notifySessionExpired, refreshAccessTokenApi } from '../../services/authService';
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
 * Automatically rotates access token via refresh token cookie if access token is expired.
 * In addition to client-side token validity, actively validates the live session
 * against GET /api/v1/company/auth/me. If the session has expired or the endpoint returns
 * an error, warns the user ("Session expired. Please log in again.") and resets the session.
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

  // Verify active token presence or valid session storage for rotation
  const hasActiveToken = tokenStorage.hasValidActiveToken();
  const hasSession = tokenStorage.hasSession();
  const isAuthorized = isAuthenticated && (hasActiveToken || hasSession);

  useEffect(() => {
    // If access token is expired but session exists, attempt refresh first before expiring
    if (isAuthenticated && tokenStorage.isAccessTokenExpired() && hasSession) {
      refreshAccessTokenApi().catch(() => {
        notifySessionExpired();
        checkAuthValidity();
      });
    } else if (!hasSession && isAuthenticated) {
      notifySessionExpired();
      checkAuthValidity();
    }
  }, [hasActiveToken, hasSession, isAuthenticated, checkAuthValidity]);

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
