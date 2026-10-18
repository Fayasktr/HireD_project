import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { tokenStorage } from '../../services/tokenStorage';
import { ROUTES } from '../paths';
import type { PublicRouteProps } from '../types';

/**
 * PublicRoute Guard
 * 
 * Manages guest-facing authentication routes (Login, Forgot Password, Reset Password).
 * When `restricted = true` (default), authenticated users with an active token are
 * redirected forward to the dashboard (or their previous intended destination from location.state).
 * 
 * Supports both nested Route wrapping (<Outlet />) and explicit element wrapping (<children />).
 */
export const PublicRoute: React.FC<PublicRouteProps> = ({
  children,
  redirectTo = ROUTES.DASHBOARD,
  restricted = true,
}) => {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasActiveToken = tokenStorage.hasValidActiveToken();

  const isUserAuthenticated = isAuthenticated && hasActiveToken;

  // If route is restricted and user is already logged in with active token, redirect forward
  if (restricted && isUserAuthenticated) {
    const originLocation = (location.state as { from?: Location })?.from;
    const targetPath = originLocation?.pathname || redirectTo;

    return <Navigate to={targetPath} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default PublicRoute;
