import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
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
  const location = useLocation()

  if (status === 'checking') {
    return <AuthLoadingScreen />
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
