import {
  useState,
  useId,
  useMemo,
  forwardRef,
  type InputHTMLAttributes,
  type FocusEvent,
  type ChangeEvent,
} from 'react'
import { Select } from './Select'
import { cn } from '@/Lib/Utils'

import {
  COUNTRY_SELECT_OPTIONS,
  getCountryPhoneRule,
  validatePhoneForCountry,
  type CountryOption,
} from './PhoneInput.constants'
export type { CountryOption }

export interface PhoneInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  error?: string
  helperText?: string
  countryCode?: string
  countryCodeWidth?: string
  onCountryCodeChange?: (code: string) => void
  containerClassName?: string
  /** Disable built-in country-code blur/switch validation when parent validates freely (e.g., full E.164 input). */
  disableCountryValidation?: boolean
}

/**
 * Unified Phone Number Input Component for HireD Admin Panel.
 * Combines the searchable country code dropdown and telephone input inside a single bordered
 * container separated by a crisp vertical divider, with per-country numbering validation.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  {
    id,
    label,
    required = false,
    error,
    helperText,
    countryCode = '+91',
    countryCodeWidth = 'w-auto',
    onCountryCodeChange,
    value,
    onChange,
    onBlur,
    disabled = false,
    className,
    containerClassName,
    placeholder,
    maxLength,
    disableCountryValidation = false,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = `${inputId}-error`
  const helperId = `${inputId}-helper`
  const [internalCountryCode, setInternalCountryCode] = useState(countryCode)
  const [hasInteracted, setHasInteracted] = useState(false)

  const activeCountryCode = onCountryCodeChange ? countryCode : internalCountryCode
  const countryRule = useMemo(() => getCountryPhoneRule(activeCountryCode), [activeCountryCode])

  const effectivePlaceholder = placeholder || countryRule?.placeholder || '9876543210'
  const effectiveMaxLength = maxLength ?? countryRule?.maxDigits ?? 15

  const internalValidationError = useMemo(() => {
    if (disableCountryValidation || error || !hasInteracted) return null
    const rawValue = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    if (!rawValue.trim()) return null
    return validatePhoneForCountry(rawValue, activeCountryCode, { required })
  }, [disableCountryValidation, error, hasInteracted, value, activeCountryCode, required])

  const activeError = error || internalValidationError || undefined
  const hasError = Boolean(activeError)
  const ariaDescribedBy = hasError ? errorId : helperText ? helperId : undefined
  const isAutoWidth = countryCodeWidth === 'w-auto'

  const handleCountryChange = (val: string) => {
    if (onCountryCodeChange) {
      onCountryCodeChange(val)
    } else {
      setInternalCountryCode(val)
    }
    const rawValue = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    if (rawValue.trim()) {
      setHasInteracted(true)
    }
  }

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange?.(e)
  }

  const handleInputBlur = (e: FocusEvent<HTMLInputElement>) => {
    if (!disableCountryValidation && e.target.value.trim()) {
      setHasInteracted(true)
    }
    onBlur?.(e)
  }

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-text mb-1.5"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Unified container housing country selector, vertical divider, and phone input with zero gap */}
      <div
        data-testid="phone-input-group"
        className={cn(
          'flex items-center w-full rounded-xl bg-surface border transition-colors',
          hasError
            ? 'border-danger focus-within:border-danger focus-within:ring-2 focus-within:ring-danger/20'
            : 'border-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
          disabled && 'opacity-50 cursor-not-allowed bg-gray-50'
        )}
      >
        <div className={cn(countryCodeWidth, 'shrink-0')}>
          <Select
            value={activeCountryCode}
            onChange={handleCountryChange}
            options={COUNTRY_SELECT_OPTIONS}
            disabled={disabled}
            searchable
            searchPlaceholder="Search country..."
            size="md"
            className={isAutoWidth ? '!w-auto' : undefined}
            triggerClassName={cn(
              '!border-0 !shadow-none !ring-0 rounded-none rounded-l-xl bg-transparent !pl-2.5 !pr-1.5 font-mono text-xs whitespace-nowrap hover:bg-surface-muted/60',
              isAutoWidth && '!w-auto'
            )}
            menuClassName="min-w-[230px] shadow-2xl"
          />
        </div>

        <div className="h-6 w-px bg-border shrink-0" aria-hidden="true" />

        <div className="flex-1 min-w-0">
          <input
            ref={ref}
            id={inputId}
            type="tel"
            inputMode="numeric"
            value={value}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            disabled={disabled}
            required={required}
            placeholder={effectivePlaceholder}
            aria-invalid={hasError || undefined}
            aria-describedby={ariaDescribedBy}
            maxLength={effectiveMaxLength}
            className={cn(
              'w-full bg-transparent text-text placeholder:text-text-muted text-sm py-2.5 px-3 rounded-r-xl focus:outline-none',
              'disabled:cursor-not-allowed',
              className
            )}
            {...props}
          />
        </div>
      </div>

      {hasError ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-danger-text">
          {activeError}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  )
})

