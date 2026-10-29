import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'
import { Spinner } from '@/Components/Ui/Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  isLoading?: boolean
  fullWidth?: boolean
  leftIcon?: ReactNode
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover active:bg-primary-hover shadow-xs',
  secondary: 'bg-surface text-text border border-border hover:bg-page active:bg-gray-100 shadow-xs',
  outline: 'bg-surface text-text border border-border hover:bg-page active:bg-gray-100 shadow-xs',
  danger: 'bg-danger text-white hover:bg-danger-hover active:bg-danger-hover shadow-xs',
  ghost: 'text-text-muted hover:text-text hover:bg-gray-100 active:bg-gray-200',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2.5 font-semibold',
}

const spinnerSizes: Record<ButtonSize, 'sm' | 'md' | 'lg'> = {
  sm: 'sm',
  md: 'sm',
  lg: 'md',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    isLoading = false,
    fullWidth = false,
    leftIcon,
    children,
    disabled,
    className,
    type = 'button',
    ...props
  },
  ref
) {
  const isButtonLoading = loading || isLoading
  const isDisabled = disabled || isButtonLoading

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isButtonLoading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-medium font-sans transition-colors cursor-pointer select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {isButtonLoading ? (
        <Spinner size={spinnerSizes[size]} className="text-current" />
      ) : (
        leftIcon
      )}
      {children}
    </button>
  )
})
