import { type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export type BadgeVariant =
  | 'super-admin'
  | 'admin'
  | 'active'
  | 'inactive'
  | 'success'
  | 'danger'
  | 'warning'
  | 'neutral'
  | 'primary'
  | 'secondary'

export interface BadgeProps {
  children: ReactNode
  variant?: BadgeVariant
  className?: string
}

const variantStyles: Record<BadgeVariant, string> = {
  'super-admin': 'bg-primary/10 text-primary border border-primary/20',
  admin: 'bg-gray-100 text-gray-700 border border-gray-200',
  active: 'bg-success-bg text-success-text border border-success-border',
  inactive: 'bg-danger-bg text-danger-text border border-danger-border',
  success: 'bg-success-bg text-success-text border border-success-border',
  danger: 'bg-danger-bg text-danger-text border border-danger-border',
  warning: 'bg-warning-bg text-warning-text border border-warning-border',
  neutral: 'bg-gray-100 text-text-muted border border-border',
  primary: 'bg-primary text-white',
  secondary: 'bg-gray-100 text-text-muted',
}

export function Badge({ children, variant = 'admin', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase select-none',
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
