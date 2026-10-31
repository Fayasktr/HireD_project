import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { isSessionExpirationActive } from '../../services/sessionExpirationManager';
import { isAccountSuspensionActive } from '../../services/accountSuspensionManager';
import { PageLoader } from '../../components/common/PageLoader';
import { ROUTES } from '../paths';
import type { PrivateRouteProps } from '../types';

/**
 * PrivateRoute Guard
 * 
 * Protects enterprise dashboard routes.
 * 1. Blocks rendering during 'checking' status with PageLoader (zero unauthorized flash).
 * 2. If session expiration banner is active, holds the view inertly so the user sees the warning.
 * 3. If unauthenticated, redirects to login preserving the return location in history state and ?from=...
 * 4. Supports optional role-based access control.
 */
export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = ROUTES.LOGIN,
  allowedRoles,
}) => {
  const location = useLocation();
  const status = useAuthStore((state) => state.status);
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const sessionExpiredWarning = useAuthStore((state) => state.sessionExpiredWarning);
  const accountSuspended = useAuthStore((state) => state.accountSuspended);

  if (status === 'checking') {
    return <PageLoader />;
  }

  // If a session expiration or account suspension warning is currently active,
  // hold the view inertly so the user sees the warning banner before being redirected to login.
  if (
    sessionExpiredWarning ||
    accountSuspended ||
    isSessionExpirationActive() ||
    isAccountSuspensionActive()
  ) {
    return (
      <div
        data-testid="session-expiring-inert"
        style={{ pointerEvents: 'none', userSelect: 'none', opacity: 0.6, transition: 'opacity 300ms' }}
      >
        {children ? <>{children}</> : <Outlet />}
      </div>
    );
  }

  if (status !== 'authenticated' || !accessToken) {
    const fullPath = location.pathname + location.search;
    return (
      <Navigate
        to={`${redirectTo}?from=${encodeURIComponent(fullPath)}`}
        state={{ from: location }}
        replace
      />
    );
  }

  // Role-based access control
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
