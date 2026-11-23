import React from 'react'
import { Lock } from 'lucide-react'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { cn } from '@/Lib/Utils'

export interface MaskedAmountProps {
  amount?: number | string | null
  prefix?: string
  className?: string
  maskedClassName?: string
  fallbackText?: string
  showLockIcon?: boolean
  suffix?: React.ReactNode
}

/**
 * Enterprise Price Masking Component (PRD FR-104).
 * Masks financial values and trip fares for unauthorized profiles (Ops Exec, HR)
 * while formatting valid currency for Super Admin, Admin, Accounts, and Lead/Head.
 */
export function MaskedAmount({
  amount,
  prefix = '₹',
  className,
  maskedClassName,
  fallbackText = '••••••',
  showLockIcon = false,
  suffix,
}: MaskedAmountProps) {
  const { canViewPrices, formatAmount } = usePriceVisibility()

  if (!canViewPrices) {
    return (
      <span
        title="Financial information restricted for your role profile"
        className={cn(
          'inline-flex items-center gap-1 font-mono tracking-wider text-text-muted select-none cursor-help',
          maskedClassName || className
        )}
      >
        <span>{prefix}{fallbackText}</span>
        {showLockIcon && <Lock className="w-3 h-3 text-text-muted/70 shrink-0" />}
        {suffix}
      </span>
    )
  }

  return (
    <span className={cn('font-mono', className)}>
      {formatAmount(amount, prefix)}
      {suffix}
    </span>
  )
}
