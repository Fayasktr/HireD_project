import { Clock, AlertTriangle } from 'lucide-react'
import type { LiveTelemetrySummary } from '../Types'

interface LiveTelemetryMetricsCardsProps {
  summary?: LiveTelemetrySummary
  isLoading?: boolean
}

export function LiveTelemetryMetricsCards({
  summary,
  isLoading,
}: LiveTelemetryMetricsCardsProps) {
  const cards = [
    {
      title: 'Minor Delays',
      value: summary?.delayedCount ?? 0,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-500/10',
    },
    {
      title: 'Major Delays',
      value: summary?.criticalDelayCount ?? 0,
      icon: AlertTriangle,
      color: 'text-rose-600',
      bg: 'bg-rose-500/10',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
      {cards.map((c) => {
        const Icon = c.icon
        return (
          <div
            key={c.title}
            className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between overflow-hidden min-w-0"
          >
            <div className="flex items-start justify-between gap-1 sm:gap-2 min-w-0">
              <span className="text-[10px] sm:text-xs font-medium text-text-muted leading-tight break-words min-w-0">
                {c.title}
              </span>
              <div className={`p-1 sm:p-1.5 rounded-md ${c.bg} ${c.color} shrink-0`}>
                <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </div>
            </div>

            <div className="mt-1.5 sm:mt-2">
              <span className="text-lg sm:text-xl font-bold tracking-tight text-text">
                {isLoading ? '...' : c.value}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
