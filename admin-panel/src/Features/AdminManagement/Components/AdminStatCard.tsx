import { type ReactNode } from 'react'
import { cn } from '@/Lib/Utils'

export interface AdminStatCardProps {
  label: string
  value: number
  icon: ReactNode
  className?: string
  loading?: boolean
}

export function AdminStatCard({ label, value, icon, className, loading }: AdminStatCardProps) {
  return (
    <div
      className={cn(
        'bg-surface rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-border shadow-xs flex items-center justify-between min-w-0',
        className
      )}
    >
      <div className="min-w-0 flex-1 pr-2">
        <p className="text-[10px] sm:text-xs font-semibold text-text-muted uppercase tracking-wider truncate">{label}</p>
        <p className="text-lg sm:text-xl font-bold text-text mt-0.5 sm:mt-1 truncate">
          {loading ? '...' : value.toLocaleString()}
        </p>
      </div>
      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-page flex items-center justify-center text-text-muted shrink-0">
        {icon}
      </div>
    </div>
  )
}
