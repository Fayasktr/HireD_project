import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { ROUTES } from '../paths';
import type { PrivateRouteProps } from '../types';

/**
 * PrivateRoute Guard
 * 
 * Protects enterprise dashboard routes. If the corporate user is not authenticated,
 * redirects them to the login page while preserving the attempted location in history
 * state (so they can be smoothly redirected back upon successful authentication).
 * 
 * Supports both nested Route wrapping (<Outlet />) and explicit element wrapping (<children />).
 */
export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = ROUTES.LOGIN,
  allowedRoles,
}) => {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);

  // Fallback check against local storage to prevent unwanted redirects during quick store hydration
  const hasStoredToken = Boolean(
    typeof window !== 'undefined' && localStorage.getItem('hired_auth_token')
  );

  const isUserAuthenticated = isAuthenticated || hasStoredToken;

  if (!isUserAuthenticated) {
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
