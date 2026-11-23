import { useState, useId, forwardRef, type InputHTMLAttributes } from 'react'
import { Select } from './Select'
import { Input } from './Input'
import { cn } from '@/Lib/Utils'

import { COUNTRY_SELECT_OPTIONS, type CountryOption } from './PhoneInput.constants'
export type { CountryOption }

export interface PhoneInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  error?: string
  helperText?: string
  countryCode?: string
  countryCodeWidth?: string
  onCountryCodeChange?: (code: string) => void
  containerClassName?: string
}

/**
 * Universal Form Phone Number Input Component for HireD Admin Panel.
 * Composes the canonical custom Select dropdown component for country codes
 * alongside the standard Input component, ensuring 100% design system consistency.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  {
    id,
    label,
    required = false,
    error,
    helperText,
    countryCode = '+91',
    countryCodeWidth = 'w-28',
    onCountryCodeChange,
    value,
    onChange,
    disabled = false,
    className,
    containerClassName,
    placeholder = '9876543210',
    maxLength = 25,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id || generatedId
  const [internalCountryCode, setInternalCountryCode] = useState(countryCode)

  const activeCountryCode = onCountryCodeChange ? countryCode : internalCountryCode

  const handleCountryChange = (val: string) => {
    if (onCountryCodeChange) {
      onCountryCodeChange(val)
    } else {
      setInternalCountryCode(val)
    }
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

      <div className="flex items-start gap-2">
        <div className={cn(countryCodeWidth, 'shrink-0 relative z-20')}>
          <Select
            value={activeCountryCode}
            onChange={handleCountryChange}
            options={COUNTRY_SELECT_OPTIONS}
            disabled={disabled}
            searchable
            searchPlaceholder="Search country..."
            size="md"
            triggerClassName="px-2 font-mono text-xs whitespace-nowrap"
            menuClassName="min-w-[220px] shadow-2xl z-[100]"
          />
        </div>

        <div className="flex-1 min-w-0">
          <Input
            ref={ref}
            id={inputId}
            type="tel"
            inputMode="numeric"
            value={value}
            onChange={onChange}
            disabled={disabled}
            placeholder={placeholder}
            error={error}
            helperText={helperText}
            maxLength={maxLength}
            className={className}
            {...props}
          />
        </div>
      </div>
    </div>
  )
})

