/**
 * RBAC & Permissions Engine for HireD Administration.
 * Defines the 6 role profiles, permission tokens, and role-to-permission matrix.
 * Strictly adheres to Single Responsibility (SRP) and Open/Closed (OCP).
 */

export type AdminRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'OPERATIONS_EXECUTIVE'
  | 'OPS_EXECUTIVE'
  | 'HR'
  | 'ACCOUNTS'
  | 'LEAD_HEAD'

export type Permission =
  // Orders & Trips (Operations)
  | 'orders:view'
  | 'orders:manage'
  | 'trips:view'
  | 'trips:manage'
  | 'trips:edit_amount'
  | 'trip_logs:view'
  | 'live_monitor:view'
  // Drivers & Fleet (HR & Ops)
  | 'drivers:view'
  | 'drivers:onboard'
  | 'drivers:availability'
  // B2B Accounts
  | 'companies:view'
  | 'companies:manage'
  // Commercials & Financials (Accounts & Admins)
  | 'financials:view'
  | 'invoices:view'
  | 'invoices:manage'
  | 'payroll:view'
  | 'payroll:manage'
  | 'reports:view'
  // Governance & Approvals
  | 'approvals:view'
  | 'approvals:act'
  // Administration
  | 'users:manage'
  | 'regions:all'

export interface RoleProfileMetadata {
  label: string
  description: string
  badgeColor: string
}

export const ROLE_PROFILES_METADATA: Record<AdminRole, RoleProfileMetadata> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    description: 'Complete cross-region access, manages internal staff, roles, and global configurations.',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  ADMIN: {
    label: 'Admin',
    description: 'Regional operational administration, exceptions, driver settings, and maker-checker approvals.',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  OPERATIONS_EXECUTIVE: {
    label: 'Operations Executive',
    description: 'Order triage, driver dispatch, trip execution, and live monitoring. Opt-in price visibility.',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  OPS_EXECUTIVE: {
    label: 'Operations Executive',
    description: 'Order triage, driver dispatch, trip execution, and live monitoring. Opt-in price visibility.',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  HR: {
    label: 'HR Specialist',
    description: 'Driver leads, driver onboarding, document verification, and availability. Trip financials masked.',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  ACCOUNTS: {
    label: 'Accounts & Finance',
    description: 'Trip financial amounts, billing, monthly statements, driver payouts, and revenue reports.',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  LEAD_HEAD: {
    label: 'Regional Lead / Head',
    description: 'Regional oversight, operational governance, escalations, and maker-checker reviews.',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
}

export const ALL_ROLES: AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'OPERATIONS_EXECUTIVE',
  'HR',
  'ACCOUNTS',
  'LEAD_HEAD',
]

/**
 * Standard matrix mapping each of the 6 roles to their specific permitted actions.
 */
export const ROLE_PERMISSIONS_MAP: Record<AdminRole, readonly Permission[]> = {
  SUPER_ADMIN: [
    'orders:view',
    'orders:manage',
    'trips:view',
    'trips:manage',
    'trips:edit_amount',
    'trip_logs:view',
    'live_monitor:view',
    'drivers:view',
    'drivers:onboard',
    'drivers:availability',
    'companies:view',
    'companies:manage',
    'financials:view',
    'invoices:view',
    'invoices:manage',
    'payroll:view',
    'payroll:manage',
    'reports:view',
    'approvals:view',
    'approvals:act',
    'users:manage',
    'regions:all',
  ],
  ADMIN: [
    'orders:view',
    'orders:manage',
    'trips:view',
    'trips:manage',
    'trips:edit_amount',
    'trip_logs:view',
    'live_monitor:view',
    'drivers:view',
    'drivers:onboard',
    'drivers:availability',
    'companies:view',
    'companies:manage',
    'financials:view',
    'invoices:view',
    'invoices:manage',
    'payroll:view',
    'payroll:manage',
    'reports:view',
    'approvals:view',
    'approvals:act',
  ],
  OPERATIONS_EXECUTIVE: [
    'orders:view',
    'orders:manage',
    'trips:view',
    'trips:manage',
    'trip_logs:view',
    'live_monitor:view',
    'drivers:view',
    'companies:view',
  ],
  OPS_EXECUTIVE: [
    'orders:view',
    'orders:manage',
    'trips:view',
    'trips:manage',
    'trip_logs:view',
    'live_monitor:view',
    'drivers:view',
    'companies:view',
  ],
  HR: [
    'drivers:view',
    'drivers:onboard',
    'drivers:availability',
    'reports:view',
  ],
  ACCOUNTS: [
    'orders:view',
    'trips:view',
    'trips:edit_amount',
    'trip_logs:view',
    'companies:view',
    'financials:view',
    'invoices:view',
    'invoices:manage',
    'payroll:view',
    'payroll:manage',
    'reports:view',
    'approvals:view',
    'approvals:act',
  ],
  LEAD_HEAD: [
    'orders:view',
    'trips:view',
    'trip_logs:view',
    'live_monitor:view',
    'drivers:view',
    'companies:view',
    'financials:view',
    'invoices:view',
    'payroll:view',
    'reports:view',
    'approvals:view',
    'approvals:act',
  ],
} as const

/**
 * Normalizes any string role to an AdminRole profile, falling back safely to OPS_EXECUTIVE.
 */
export function normalizeRole(role?: string | null): AdminRole {
  if (!role) return 'OPERATIONS_EXECUTIVE'
  const upper = role.toUpperCase().replace(/[\s-]+/g, '_')
  if (upper === 'OPS_EXECUTIVE' || upper === 'OPERATIONS_EXECUTIVE') return 'OPERATIONS_EXECUTIVE'
  if (upper === 'HR' || upper === 'HR_SPECIALIST') return 'HR'
  if (upper === 'ACCOUNTS' || upper === 'ACCOUNTS_AND_FINANCE' || upper === 'FINANCE_ADMIN') return 'ACCOUNTS'
  if (upper === 'SUPERADMIN' || upper === 'SUPER_ADMIN') return 'SUPER_ADMIN'
  if (upper === 'LEAD_HEAD' || upper === 'REGIONAL_LEAD' || upper === 'REGIONAL_HEAD') return 'LEAD_HEAD'
  if (ALL_ROLES.includes(upper as AdminRole)) {
    return upper as AdminRole
  }
  // Fallbacks for legacy tokens
  if (upper === 'DISPATCHER') return 'OPERATIONS_EXECUTIVE'
  return 'OPERATIONS_EXECUTIVE'
}

/**
 * Pure helper to verify if a role possesses a specific permission.
 */
export function hasPermission(role: AdminRole | string | undefined | null, permission: Permission): boolean {
  const normalized = normalizeRole(role)
  const permissions = ROLE_PERMISSIONS_MAP[normalized] || []
  return permissions.includes(permission)
}

/**
 * Pure helper to verify if a role possesses any of the provided permissions.
 */
export function hasAnyPermission(
  role: AdminRole | string | undefined | null,
  permissions: readonly Permission[]
): boolean {
  const normalized = normalizeRole(role)
  const rolePermissions = ROLE_PERMISSIONS_MAP[normalized] || []
  return permissions.some((p) => rolePermissions.includes(p))
}

/**
 * Pure helper to verify if a role possesses all provided permissions.
 */
export function hasAllPermissions(
  role: AdminRole | string | undefined | null,
  permissions: readonly Permission[]
): boolean {
  const normalized = normalizeRole(role)
  const rolePermissions = ROLE_PERMISSIONS_MAP[normalized] || []
  return permissions.every((p) => rolePermissions.includes(p))
}
