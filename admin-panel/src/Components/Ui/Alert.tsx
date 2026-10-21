import { type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/Lib/Utils'

export type AlertVariant = 'error' | 'danger' | 'success' | 'warning' | 'info'

export interface AlertProps {
  variant?: AlertVariant
  title?: string
  icon?: ReactNode
  children?: ReactNode
  className?: string
}

const errorStyle = {
  container: 'bg-danger-bg border-danger-border text-danger-text',
  iconColor: 'text-danger-text',
}

const variantStyles: Record<AlertVariant, { container: string; iconColor: string }> = {
  error: errorStyle,
  danger: errorStyle,
  success: {
    container: 'bg-success-bg border-success-border text-success-text',
    iconColor: 'text-success-text',
  },
  warning: {
    container: 'bg-warning-bg border-warning-border text-warning-text',
    iconColor: 'text-warning-text',
  },
  info: {
    container: 'bg-info-bg border-info-border text-info-text',
    iconColor: 'text-info-text',
  },
}

const defaultIcons: Record<AlertVariant, typeof AlertCircle> = {
  error: AlertCircle,
  danger: AlertCircle,
  success: CheckCircle2,
  warning: AlertTriangle,
  info: Info,
}

export function Alert({
  variant = 'info',
  title,
  icon,
  children,
  className,
}: AlertProps) {
  const styles = variantStyles[variant]
  const IconComponent = defaultIcons[variant]

  const renderedIcon =
    icon !== undefined ? (
      icon
    ) : (
      <IconComponent className={cn('h-5 w-5 shrink-0 mt-0.5', styles.iconColor)} aria-hidden="true" />
    )

  return (
    <div
      role="alert"
      className={cn(
        'flex gap-3 rounded-xl border p-4 text-sm font-sans',
        styles.container,
        className
      )}
    >
      {renderedIcon}
      <div className="flex-1 space-y-1">
        {title && <h5 className="font-semibold leading-none">{title}</h5>}
        {children && <div className="leading-relaxed">{children}</div>}
      </div>
    </div>
  )
}
