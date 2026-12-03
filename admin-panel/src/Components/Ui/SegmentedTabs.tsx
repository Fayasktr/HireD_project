import { type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export interface SegmentedTabItem<T extends string = string> {
  id: T
  label: string
  badge?: number | string
  icon?: ReactNode
}

export interface SegmentedTabsProps<T extends string = string> {
  items: SegmentedTabItem<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel?: string
  className?: string
  fullWidthOnMobile?: boolean
}

/**
 * Unified segmented tab control for switching views or status filters consistently.
 */
export function SegmentedTabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel = 'View options',
  className,
  fullWidthOnMobile = true,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 p-1 bg-surface-muted border border-border rounded-xl overflow-x-auto',
        fullWidthOnMobile && 'w-full lg:w-auto',
        className
      )}
    >
      {items.map((item) => {
        const isActive = value === item.id
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap select-none',
              fullWidthOnMobile && 'flex-1 lg:flex-initial',
              isActive
                ? 'bg-surface text-text shadow-2xs'
                : 'text-text-muted hover:text-text'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && Number(item.badge) > 0 && (
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums',
                  isActive ? 'bg-primary/10 text-primary' : 'bg-amber-100 text-amber-800'
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
