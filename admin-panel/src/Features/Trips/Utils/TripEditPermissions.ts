import { STAFF_ROLES } from '@/Lib/Constants'

interface AdminRoleLike {
  isSuperAdmin?: boolean
  role?: string | null
}

export function canEditPreStartRole(admin: AdminRoleLike | null | undefined): boolean {
  if (!admin) return false
  return (
    Boolean(admin.isSuperAdmin) ||
    admin.role === STAFF_ROLES.SUPER_ADMIN ||
    admin.role === STAFF_ROLES.ADMIN ||
    admin.role === STAFF_ROLES.OPERATIONS_EXECUTIVE ||
    admin.role === STAFF_ROLES.OPS_EXECUTIVE
  )
}

export function canEditTripAmountRole(admin: AdminRoleLike | null | undefined): boolean {
  if (!admin) return false
  return (
    Boolean(admin.isSuperAdmin) ||
    admin.role === STAFF_ROLES.SUPER_ADMIN ||
    admin.role === STAFF_ROLES.ADMIN ||
    admin.role === STAFF_ROLES.ACCOUNTS
  )
}
