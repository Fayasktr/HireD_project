import { Radio, CheckCircle2, Clock, AlertTriangle, ShieldAlert } from 'lucide-react'
import type { LiveTelemetrySummary } from '../Types'

interface LiveTelemetryMetricsCardsProps {
  summary?: LiveTelemetrySummary
  isLoading?: boolean
  onDistressClick?: () => void
}

export function LiveTelemetryMetricsCards({
  summary,
  isLoading,
  onDistressClick,
}: LiveTelemetryMetricsCardsProps) {
  const cards = [
    {
      title: 'Active Hauls En Route',
      value: summary?.totalOngoing ?? 0,
      icon: Radio,
      color: 'text-primary',
      bg: 'bg-primary/10',
      badge: 'Live Fleet',
    },
    {
      title: 'En Route (On Time)',
      value: summary?.onTimeCount ?? 0,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-500/10',
      badge: 'Nominal',
    },
    {
      title: 'Moderate Delays',
      value: summary?.delayedCount ?? 0,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-500/10',
      badge: 'Attention',
    },
    {
      title: 'Critical Delays',
      value: summary?.criticalDelayCount ?? 0,
      icon: AlertTriangle,
      color: 'text-rose-600',
      bg: 'bg-rose-500/10',
      badge: 'Action Required',
    },
    {
      title: 'Active Distress Alerts',
      value: summary?.concernsCount ?? 0,
      icon: ShieldAlert,
      color: 'text-red-600',
      bg: 'bg-red-500/10',
      badge: 'Emergency',
      onClick: onDistressClick,
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((c) => {
        const Icon = c.icon
        const isClickable = Boolean(c.onClick)
        return (
          <div
            key={c.title}
            onClick={c.onClick}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            className={`p-4 rounded-2xl bg-surface border border-border shadow-xs flex flex-col justify-between transition-all ${
              isClickable ? 'cursor-pointer hover:border-red-500/50 hover:shadow-md' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                {c.title}
              </span>
              <div className={`p-2 rounded-xl ${c.bg} ${c.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-text">
                {isLoading ? '...' : c.value}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-muted text-text-muted border border-border">
                {c.badge}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
