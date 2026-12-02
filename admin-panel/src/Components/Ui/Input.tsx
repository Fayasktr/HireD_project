import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  leftIcon?: ReactNode
  rightElement?: ReactNode
  error?: string
  helperText?: string
}

const PICKER_INPUT_TYPES = new Set(['date', 'datetime-local', 'time', 'month'])

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    leftIcon,
    rightElement,
    error,
    helperText,
    id,
    className,
    disabled,
    type,
    onClick,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = `${inputId}-error`
  const helperId = `${inputId}-helper`

  const hasError = Boolean(error)
  const isPickerInput = Boolean(type && PICKER_INPUT_TYPES.has(type))
  const ariaDescribedBy = hasError ? errorId : helperText ? helperId : undefined

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5"
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <div className="pointer-events-none absolute left-0 pl-3 flex items-center text-text-muted">
            {leftIcon}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          type={type}
          disabled={disabled}
          aria-invalid={hasError || undefined}
          aria-describedby={ariaDescribedBy}
          onClick={(e) => {
            onClick?.(e)
            if (!disabled && isPickerInput) {
              try {
                e.currentTarget.showPicker?.()
              } catch {
                // Ignore browsers/environments that restrict programmatic picker opening
              }
            }
          }}
          className={cn(
            'w-full rounded-xl bg-surface border text-text placeholder:text-text-muted text-sm py-2.5 transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-offset-0',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            isPickerInput &&
              'cursor-pointer [color-scheme:light] [&::-webkit-calendar-picker-indicator]:cursor-pointer',
            leftIcon ? 'pl-10' : 'pl-3.5',
            rightElement ? 'pr-10' : 'pr-3.5',
            hasError
              ? 'border-danger focus:border-danger focus:ring-danger/20'
              : 'border-border focus:border-primary focus:ring-primary/20',
            className
          )}
          {...props}
        />

        {rightElement && (
          <div className="absolute right-0 pr-3 flex items-center">
            {rightElement}
          </div>
        )}
      </div>

      {hasError ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-danger-text">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  )
})
