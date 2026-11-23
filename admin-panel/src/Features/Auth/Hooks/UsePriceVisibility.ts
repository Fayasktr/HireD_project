import { usePermission } from './UsePermission'

export interface PriceVisibility {
  /**
   * Whether the authenticated user has permission to view financial amounts and trip prices.
   * False for OPS_EXECUTIVE and HR roles.
   */
  canViewPrices: boolean
  /**
   * Pure masking formatter: returns formatted currency if permitted, or masked string '••••••'.
   */
  formatAmount: (amount?: number | string | null, prefix?: string) => string
  /**
   * Active role of the user
   */
  role: string
}

export function usePriceVisibility(): PriceVisibility {
  const { can, role, isSuperAdmin, admin } = usePermission()

  // PRD FR-104 & Phase 2 Staff RBAC:
  // Ops Executive and HR have prices masked by default. Admin, Head, Super Admin, Accounts can view.
  // An Operations Executive can view prices if explicitly granted via canViewPrices flag.
  const canViewPrices = Boolean(
    isSuperAdmin ||
    can('financials:view') ||
    (role === 'OPERATIONS_EXECUTIVE' && admin?.canViewPrices)
  )

  const formatAmount = (amount?: number | string | null, prefix = '₹'): string => {
    if (!canViewPrices) {
      return `${prefix}••••••`
    }

    if (amount === null || amount === undefined || amount === '') {
      return `${prefix}0`
    }

    const numeric = typeof amount === 'number' ? amount : Number(amount)
    if (isNaN(numeric)) {
      return `${prefix}0`
    }

    return `${prefix}${numeric.toLocaleString('en-IN')}`
  }

  return {
    canViewPrices,
    formatAmount,
    role,
  }
}
