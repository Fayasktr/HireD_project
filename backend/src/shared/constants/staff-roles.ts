// Phase 2 internal staff roles and RBAC policy groups

export const ALL_STAFF_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'OPERATIONS_EXECUTIVE',
  'HR',
  'ACCOUNTS',
  'LEAD_HEAD',
] as const;

export const MANAGEABLE_STAFF_ROLES = [
  'ADMIN',
  'OPERATIONS_EXECUTIVE',
  'HR',
  'ACCOUNTS',
  'LEAD_HEAD',
] as const;

export type StaffRole = (typeof ALL_STAFF_ROLES)[number];
export type ManageableStaffRole = (typeof MANAGEABLE_STAFF_ROLES)[number];

export const STAFF_ROLE_GROUPS = {
  ALL: ALL_STAFF_ROLES,
  SUPER_ADMIN_ONLY: ['SUPER_ADMIN'] as const,
  ADMIN_LEVEL: ['SUPER_ADMIN', 'ADMIN'] as const,
  OPERATIONS: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'LEAD_HEAD'] as const,
  OPERATIONS_WRITE: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE'] as const,
  FINANCE_WRITE: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS'] as const,
  FINANCE: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'LEAD_HEAD'] as const,
  HR_ONBOARDING: ['SUPER_ADMIN', 'ADMIN', 'HR', 'LEAD_HEAD'] as const,
  DRIVER_DIRECTORY_READ: ['SUPER_ADMIN', 'ADMIN', 'HR', 'OPERATIONS_EXECUTIVE', 'LEAD_HEAD'] as const,
  DRIVER_MANAGEMENT: ['SUPER_ADMIN', 'ADMIN', 'HR'] as const,
  DRIVER_ADMIN_APPROVAL: ['SUPER_ADMIN', 'ADMIN'] as const,
  OUTSOURCED_PAYOUT_REVIEW: ['SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD'] as const,
  COMPANY_WRITE: ['SUPER_ADMIN', 'ADMIN'] as const,
  COMPANY_SPLITS: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS'] as const,
  PRICE_CHART_WRITE: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'HR'] as const,
  REPORTS_FINANCIAL: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'LEAD_HEAD'] as const,
  REPORTS_OPERATIONAL: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'ACCOUNTS', 'LEAD_HEAD'] as const,
  REPORTS_DRIVER_ACTIVITY: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'HR', 'ACCOUNTS', 'LEAD_HEAD'] as const,
  TRIP_LOGS_READ: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'ACCOUNTS', 'LEAD_HEAD'] as const,
} as const;

export function isStaffRole(role: string | undefined | null): role is StaffRole {
  return typeof role === 'string' && (ALL_STAFF_ROLES as readonly string[]).includes(role);
}

// Determine whether a staff member can view trip-level prices
export function hasPriceVisibility(user: { role?: string; canViewPrices?: boolean } | undefined | null): boolean {
  if (!user?.role) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'LEAD_HEAD' || user.role === 'ACCOUNTS') {
    return true;
  }
  if (user.role === 'OPERATIONS_EXECUTIVE') {
    return Boolean(user.canViewPrices);
  }
  return false;
}

export function hasTripOtpVisibility(role: string | undefined | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'OPERATIONS_EXECUTIVE';
}
