import type { ReactNode } from 'react'
import { usePermission } from '../Hooks/UsePermission'
import type { AdminRole, Permission } from '../Utils/Permissions'

export interface PermissionGuardProps {
  permission?: Permission
  permissions?: readonly Permission[]
  allowedRoles?: readonly AdminRole[]
  fallback?: ReactNode
  children: ReactNode
}

/**
 * Conditional UI wrapper that renders its children only if the logged-in
 * admin holds the requested role(s) or permission(s).
 */
export function PermissionGuard({
  permission,
  permissions,
  allowedRoles,
  fallback = null,
  children,
}: PermissionGuardProps) {
  const { can, canAny, hasRole, isSuperAdmin } = usePermission()

  if (isSuperAdmin) {
    return <>{children}</>
  }

  if (allowedRoles && allowedRoles.length > 0) {
    if (!hasRole(...allowedRoles)) {
      return <>{fallback}</>
    }
  }

  if (permission && !can(permission)) {
    return <>{fallback}</>
  }

  if (permissions && permissions.length > 0 && !canAny(permissions)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
