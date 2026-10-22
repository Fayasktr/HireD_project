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
        'bg-surface rounded-2xl p-5 border border-border shadow-xs flex items-center justify-between',
        className
      )}
    >
      <div>
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-bold text-text mt-1">
          {loading ? '...' : value.toLocaleString()}
        </p>
      </div>
      <div className="h-10 w-10 rounded-xl bg-page flex items-center justify-center text-text-muted shrink-0">
        {icon}
      </div>
    </div>
  )
}
