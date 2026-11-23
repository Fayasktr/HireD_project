import { Navigate, Outlet } from 'react-router-dom'
import { DASHBOARD } from '@/Lib/Constants'
import { usePermission } from '../Hooks/UsePermission'
import { useAuthStore } from '../Store/AuthStore'
import { isSessionExpirationActive } from '../Services/SessionExpirationManager'
import type { AdminRole, Permission } from '../Utils/Permissions'

export interface RequirePermissionProps {
  permission?: Permission
  permissions?: readonly Permission[]
  allowedRoles?: readonly AdminRole[]
  fallbackRoute?: string
}

export function RequirePermission({
  permission,
  permissions,
  allowedRoles,
  fallbackRoute = DASHBOARD,
}: RequirePermissionProps) {
  const { can, canAny, hasRole, isSuperAdmin } = usePermission()
  const status = useAuthStore((state) => state.status)
  const sessionExpiredWarning = useAuthStore((state) => state.sessionExpiredWarning)

  // If session expiration warning is active or auth is not yet authenticated,
  // let PrivateRoute handle authentication transitions without hijacking the return URL.
  if (sessionExpiredWarning || isSessionExpirationActive() || status !== 'authenticated') {
    return <Outlet />
  }

  if (isSuperAdmin) {
    return <Outlet />
  }

  let isAuthorized = true

  if (allowedRoles && allowedRoles.length > 0) {
    if (!hasRole(...allowedRoles)) {
      isAuthorized = false
    }
  }

  if (isAuthorized && permission) {
    if (!can(permission)) {
      isAuthorized = false
    }
  }

  if (isAuthorized && permissions && permissions.length > 0) {
    if (!canAny(permissions)) {
      isAuthorized = false
    }
  }

  if (!isAuthorized) {
    return <Navigate to={fallbackRoute} replace />
  }

  return <Outlet />
}
