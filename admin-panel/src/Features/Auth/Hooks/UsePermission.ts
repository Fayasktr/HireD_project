import { useMemo } from 'react'
import { STAFF_ROLES } from '@/Lib/Constants'
import { useAuthStore } from '../Store/AuthStore'
import {
  type AdminRole,
  type Permission,
  ROLE_PERMISSIONS_MAP,
  normalizeRole,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
} from '../Utils/Permissions'

export function usePermission() {
  const admin = useAuthStore((state) => state.admin)

  const role = useMemo<AdminRole>(() => {
    if (admin?.isSuperAdmin) return STAFF_ROLES.SUPER_ADMIN
    return normalizeRole(admin?.role)
  }, [admin?.isSuperAdmin, admin?.role])

  const permissions = useMemo<readonly Permission[]>(() => {
    return ROLE_PERMISSIONS_MAP[role] || []
  }, [role])

  const can = (permission: Permission): boolean => {
    if (admin?.isSuperAdmin) return true
    return hasPermission(role, permission)
  }

  const canAny = (perms: readonly Permission[]): boolean => {
    if (admin?.isSuperAdmin) return true
    return hasAnyPermission(role, perms)
  }

  const canAll = (perms: readonly Permission[]): boolean => {
    if (admin?.isSuperAdmin) return true
    return hasAllPermissions(role, perms)
  }

  const hasRole = (...roles: AdminRole[]): boolean => {
    if (admin?.isSuperAdmin && roles.includes(STAFF_ROLES.SUPER_ADMIN)) return true
    return roles.includes(role)
  }

  return {
    admin,
    role,
    isSuperAdmin: Boolean(admin?.isSuperAdmin || role === STAFF_ROLES.SUPER_ADMIN),
    permissions,
    can,
    canAny,
    canAll,
    hasRole,
  }
}
