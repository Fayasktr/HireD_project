interface AdminRoleLike {
  isSuperAdmin?: boolean
  role?: string | null
}

export function canEditPreStartRole(admin: AdminRoleLike | null | undefined): boolean {
  if (!admin) return false
  return (
    Boolean(admin.isSuperAdmin) ||
    admin.role === 'SUPER_ADMIN' ||
    admin.role === 'ADMIN' ||
    admin.role === 'OPERATIONS_EXECUTIVE' ||
    admin.role === 'OPS_EXECUTIVE' ||
    admin.role === 'LEAD_HEAD'
  )
}

export function canEditTripAmountRole(admin: AdminRoleLike | null | undefined): boolean {
  if (!admin) return false
  return (
    Boolean(admin.isSuperAdmin) ||
    admin.role === 'SUPER_ADMIN' ||
    admin.role === 'ADMIN' ||
    admin.role === 'ACCOUNTS' ||
    admin.role === 'LEAD_HEAD'
  )
}
