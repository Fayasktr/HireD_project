import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { PageLoader } from '../../components/common/PageLoader';
import { getSafeRedirectUrl } from '../../utils/redirectUrl';
import { ROUTES } from '../paths';
import type { PublicRouteProps } from '../types';

/**
 * PublicRoute Guard
 * 
 * Manages guest-facing authentication routes (Login, Forgot Password, Reset Password).
 * 1. Blocks during 'checking' status with PageLoader to prevent layout flicker while
 *    session restoration resolves.
 * 2. When `restricted = true` (default), authenticated users with an active session are
 *    redirected forward to the dashboard or their previous intended destination.
 */
export const PublicRoute: React.FC<PublicRouteProps> = ({
  children,
  redirectTo = ROUTES.DASHBOARD,
  restricted = true,
}) => {
  const location = useLocation();
  const status = useAuthStore((state) => state.status);
  const accessToken = useAuthStore((state) => state.accessToken);

  if (status === 'checking') {
    return <PageLoader />;
  }

  if (restricted && status === 'authenticated' && accessToken) {
    const searchParams = new URLSearchParams(location.search);
    const fromQuery = searchParams.get('from');
    const fromState = (location.state as { from?: { pathname?: string; search?: string } })?.from;
    const statePath = fromState ? `${fromState.pathname || ''}${fromState.search || ''}` : undefined;
    const targetUrl = getSafeRedirectUrl(fromQuery || statePath);

    return <Navigate to={targetUrl || redirectTo} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default PublicRoute;
