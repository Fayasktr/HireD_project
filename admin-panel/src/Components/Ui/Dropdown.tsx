import React, { useState, useRef, useEffect, useId, useMemo } from 'react'
import { ChevronDown, Check, Search, X } from 'lucide-react'
import { cn } from '@/Lib/Utils'

export interface DropdownOption<T extends string = string> {
  value: T
  label: string
  icon?: React.ReactNode
  description?: string
  badge?: string
  badgeVariant?: 'default' | 'success' | 'warning' | 'danger'
  disabled?: boolean
  group?: string
}

export type DropdownSize = 'sm' | 'md' | 'lg'

export interface DropdownProps<T extends string = string> {
  id?: string
  name?: string
  label?: string
  required?: boolean
  value: T
  onChange: (value: T) => void
  options: DropdownOption<T>[]
  placeholder?: string
  searchable?: boolean
  inlineMenu?: boolean
  searchPlaceholder?: string
  clearable?: boolean
  error?: string
  helperText?: string
  disabled?: boolean
  leftIcon?: React.ReactNode
  size?: DropdownSize
  className?: string
  triggerClassName?: string
  menuClassName?: string
}

const SIZE_STYLES: Record<DropdownSize, { trigger: string; text: string; icon: string }> = {
  sm: {
    trigger: 'h-8 px-2.5 text-xs',
    text: 'text-xs',
    icon: 'w-3.5 h-3.5',
  },
  md: {
    trigger: 'h-10 px-3 text-xs',
    text: 'text-xs',
    icon: 'w-4 h-4',
  },
  lg: {
    trigger: 'h-11 px-3.5 text-sm',
    text: 'text-sm',
    icon: 'w-4.5 h-4.5',
  },
}

const BADGE_VARIANTS: Record<string, string> = {
  default: 'bg-gray-100 text-text-muted border-gray-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
}

/**
 * Universal Form Selection Dropdown Component for HireD Admin Panel.
 * Supports searchable option filtering, custom icons, option badges, groups, clearable values,
 * and keyboard navigation with an accessible underlying native select.
 */
export function Dropdown<T extends string = string>({
  id,
  name,
  label,
  required = false,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchable = false,
  inlineMenu = false,
  searchPlaceholder = 'Search options...',
  clearable = false,
  error,
  helperText,
  disabled = false,
  leftIcon,
  size = 'md',
  className,
  triggerClassName,
  menuClassName,
}: DropdownProps<T>) {
  const generatedId = useId()
  const selectId = id || generatedId
  const errorId = `${selectId}-error`
  const helperId = `${selectId}-helper`

  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const hasError = Boolean(error)
  const selectedOption = options.find((opt) => opt.value === value)
  const sizeConfig = SIZE_STYLES[size]

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchable) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
    } else if (!isOpen) {
      setTimeout(() => {
        setSearchQuery('')
      }, 0)
    }
  }, [isOpen, searchable])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options
    const q = searchQuery.toLowerCase().trim()
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    )
  }, [options, searchQuery])

  // Group filtered options if groups exist
  const groupedOptions = useMemo(() => {
    const hasGroups = filteredOptions.some((opt) => Boolean(opt.group))
    if (!hasGroups) return null

    const groups: Record<string, DropdownOption<T>[]> = {}
    for (const opt of filteredOptions) {
      const g = opt.group || 'Other'
      if (!groups[g]) groups[g] = []
      groups[g].push(opt)
    }
    return groups
  }, [filteredOptions])

  const handleSelect = (optionValue: T) => {
    onChange(optionValue)
    setIsOpen(false)
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('' as T)
  }

  return (
    <div className={cn('w-full relative', isOpen ? 'z-[100]' : 'z-10', className)} ref={containerRef}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold text-text block mb-1"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Custom Dropdown Trigger */}
      <div
        data-testid="dropdown-trigger"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={`${selectId}-listbox`}
        tabIndex={disabled ? -1 : 0}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev)
        }}
        onKeyDown={(e) => {
          if (disabled) return
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault()
            setIsOpen(true)
          } else if (e.key === 'Escape') {
            setIsOpen(false)
          }
        }}
        className={cn(
          'w-full bg-surface border rounded-xl font-medium flex items-center justify-between transition-all select-none cursor-pointer shadow-2xs',
          sizeConfig.trigger,
          isOpen
            ? 'border-primary ring-2 ring-primary/10 shadow-xs'
            : hasError
            ? 'border-rose-400 ring-1 ring-rose-400'
            : 'border-border hover:border-border-hover',
          disabled && 'opacity-50 cursor-not-allowed bg-gray-50',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {leftIcon && <span className="shrink-0 text-text-muted">{leftIcon}</span>}
          {selectedOption ? (
            <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
              {selectedOption.icon && <span className="shrink-0">{selectedOption.icon}</span>}
              <span className={cn('truncate text-text font-medium', sizeConfig.text)}>
                {selectedOption.label}
              </span>
              {selectedOption.badge && (
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-md shrink-0 font-medium border',
                    BADGE_VARIANTS[selectedOption.badgeVariant || 'default']
                  )}
                >
                  {selectedOption.badge}
                </span>
              )}
            </div>
          ) : (
            <span className={cn('text-text-muted truncate', sizeConfig.text)}>{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-1.5">
          {clearable && selectedOption && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-0.5 text-text-muted hover:text-text rounded-md transition-colors"
              aria-label="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn(
              'transition-transform duration-200 text-text-muted',
              sizeConfig.icon,
              isOpen && 'rotate-180 text-primary'
            )}
          />
        </div>
      </div>

      {/* Accessible native select for Screen Readers / Test Runners */}
      <select
        id={selectId}
        name={name}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="sr-only"
        tabIndex={-1}
      >
        <option value="" disabled={required}>
          {placeholder}
        </option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Custom Popover Dropdown Listbox */}
      {isOpen && (
        <div
          id={`${selectId}-listbox`}
          role="listbox"
          aria-labelledby={label ? selectId : undefined}
          className={cn(
            'mt-1.5 bg-surface border border-border rounded-xl shadow-xl py-1.5 max-h-64 overflow-y-auto space-y-0.5 animate-in fade-in-50 zoom-in-95 duration-100',
            inlineMenu ? 'w-full overflow-x-hidden' : 'absolute left-0 top-full z-[110] min-w-full',
            menuClassName
          )}
        >
          {/* Optional Search Input */}
          {searchable && (
            <div className="p-2 border-b border-border mb-1">
              <div className="flex items-center gap-2 px-2.5 py-1.5 bg-page rounded-lg border border-border text-xs">
                <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="min-w-0 w-full bg-transparent text-text focus:outline-hidden text-xs placeholder:text-text-muted"
                  onClick={(e) => e.stopPropagation()}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setSearchQuery('')
                    }}
                    className="text-text-muted hover:text-text"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-3 text-xs text-text-muted text-center">
              No matching options found
            </div>
          ) : groupedOptions ? (
            Object.entries(groupedOptions).map(([groupName, groupOpts]) => (
              <div key={groupName} className="space-y-0.5">
                <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-text-muted block">
                  {groupName}
                </span>
                {groupOpts.map((opt) => renderOptionItem(opt))}
              </div>
            ))
          ) : (
            filteredOptions.map((opt) => renderOptionItem(opt))
          )}
        </div>
      )}

      {hasError ? (
        <p id={errorId} className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1 text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  )

  function renderOptionItem(option: DropdownOption<T>) {
    const isSelected = option.value === value
    return (
      <div
        key={option.value}
        role="option"
        aria-selected={isSelected}
        onClick={(e) => {
          e.stopPropagation()
          if (!option.disabled) {
            handleSelect(option.value)
          }
        }}
        className={cn(
          'px-3 py-2 text-xs flex items-center justify-between cursor-pointer transition-colors rounded-lg mx-1',
          isSelected
            ? 'bg-purple-50 text-primary font-semibold'
            : 'text-text hover:bg-page',
          option.disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {option.icon && <span className="shrink-0">{option.icon}</span>}
          <div className="min-w-0 flex-1">
            <span className="block truncate">{option.label}</span>
            {option.description && (
              <span className={cn('block text-[11px] text-text-muted', inlineMenu ? 'wrap-anywhere' : 'truncate')}>
                {option.description}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {option.badge && (
            <span
              className={cn(
                'text-[10px] px-1.5 py-0.5 rounded-md font-medium border',
                BADGE_VARIANTS[option.badgeVariant || 'default']
              )}
            >
              {option.badge}
            </span>
          )}
          {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
        </div>
      </div>
    )
  }
}

// -------------------------------------------------------------
// Dropdown Menu Component (Action Popovers / 3-Dots Action Menus)
// -------------------------------------------------------------

export interface DropdownMenuItem {
  id: string
  label: string
  icon?: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'default' | 'danger' | 'warning'
  divider?: boolean
  badge?: string
}

export interface DropdownMenuProps {
  trigger: React.ReactNode
  items: DropdownMenuItem[]
  align?: 'left' | 'right'
  className?: string
  menuClassName?: string
}

/**
 * Universal Action Menu Dropdown for buttons, tables, and navbars.
 */
export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  trigger,
  items,
  align = 'right',
  className,
  menuClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  return (
    <div className={cn('relative inline-block', className)} ref={menuRef}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setIsOpen((prev) => !prev)
          } else if (e.key === 'Escape') {
            setIsOpen(false)
          }
        }}
        className="cursor-pointer inline-flex items-center"
      >
        {trigger}
      </div>

      {isOpen && (
        <div
          role="menu"
          className={cn(
            'absolute top-full mt-1.5 z-50 min-w-[180px] bg-surface border border-border rounded-xl shadow-lg py-1 animate-in fade-in-50 zoom-in-95 duration-100',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName
          )}
        >
          {items.map((item, index) => {
            if (item.divider) {
              return <div key={`divider-${index}`} className="my-1 border-t border-border" />
            }
            const isDanger = item.variant === 'danger'
            const isWarning = item.variant === 'warning'
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (!item.disabled) {
                    item.onClick?.()
                    setIsOpen(false)
                  }
                }}
                className={cn(
                  'w-full px-3 py-2 text-xs flex items-center justify-between text-left transition-colors cursor-pointer',
                  isDanger
                    ? 'text-rose-600 hover:bg-rose-50'
                    : isWarning
                    ? 'text-amber-600 hover:bg-amber-50'
                    : 'text-text hover:bg-page',
                  item.disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-gray-100 text-text-muted font-medium border border-gray-200">
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
