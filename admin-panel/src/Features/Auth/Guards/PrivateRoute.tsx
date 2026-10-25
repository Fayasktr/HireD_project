import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { isSessionExpirationActive } from '@/Features/Auth/Services/SessionExpirationManager'
import { AuthLoadingScreen } from '@/Features/Auth/Components/AuthLoadingScreen'
import { LOGIN, DASHBOARD } from '@/Lib/Constants'

export interface PrivateRouteProps {
  children?: ReactNode
  redirectTo?: string
  allowedRoles?: string[]
}

export function PrivateRoute({
  children,
  redirectTo = LOGIN,
  allowedRoles,
}: PrivateRouteProps = {}) {
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const admin = useAuthStore((state) => state.admin)
  const sessionExpiredWarning = useAuthStore((state) => state.sessionExpiredWarning)
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
  }

  // If a session expiration warning is currently active (the ~2-second countdown),
  // hold the view inertly so the user sees the warning banner before being redirected to login.
  if (sessionExpiredWarning || isSessionExpirationActive()) {
    return (
      <div
        data-testid="session-expiring-inert"
        className="pointer-events-none select-none opacity-60 transition-opacity duration-300"
      >
        {children ? children : <Outlet />}
      </div>
    )
  }

  if (status !== 'authenticated' || !accessToken || !admin) {
    const fullPath = location.pathname + location.search
    return (
      <Navigate
        to={`${redirectTo}?from=${encodeURIComponent(fullPath)}`}
        state={{ from: location }}
        replace
      />
    )
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const adminRole = (admin.role || (admin.isSuperAdmin ? 'super_admin' : 'admin')).toLowerCase()
    const hasRole = allowedRoles.some((r) => r.toLowerCase() === adminRole)
    if (!hasRole) {
      return <Navigate to={DASHBOARD} replace />
    }
  }

  return children ? <>{children}</> : <Outlet />
}

export default PrivateRoute
