import { ChevronRight, Clock, RotateCcw, UserPlus } from 'lucide-react'
import type { DriverOnboardingSummary } from '@/Features/Drivers/Types'

interface DriverOnboardingMetricsCardsProps {
  summary?: DriverOnboardingSummary
  activeStatus: string
  onSelectStatus: (status: string) => void
}

export function DriverOnboardingMetricsCards({
  summary,
  activeStatus,
  onSelectStatus,
}: DriverOnboardingMetricsCardsProps) {
  const cards = [
    {
      status: 'PENDING_REVIEW',
      label: 'Pending Verification',
      count: summary?.pending_verification,
      icon: Clock,
      iconTone: 'bg-primary/10 text-primary border-primary/20',
      accentBar: 'bg-gradient-to-r from-primary to-accent',
    },
    {
      status: 'PENDING_ONBOARDING',
      label: 'New Applications',
      count: summary?.on_boardings,
      icon: UserPlus,
      iconTone: 'bg-info-bg text-primary border-info-border',
      accentBar: 'bg-gradient-to-r from-accent to-primary',
    },
    {
      status: 'REUPLOAD_PENDING',
      label: 'Waiting for Re-upload',
      count: summary?.['re-uploads'],
      icon: RotateCcw,
      iconTone: 'bg-warning-bg text-warning-text border-warning-border',
      accentBar: 'bg-amber-500',
    },
  ]

  return (
    <div
      className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs select-none"
      aria-label="Onboarding workload"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border">
        {cards.map(({ status, label, count, icon: Icon, iconTone, accentBar }) => {
          const selected = activeStatus === status
          return (
            <button
              key={status}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectStatus(selected ? 'ALL' : status)}
              className={`relative flex flex-col justify-between p-4 text-left transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                selected ? 'bg-info-bg/70' : 'bg-surface hover:bg-info-bg/30'
              }`}
            >
              {selected && (
                <span className={`absolute top-0 left-0 right-0 h-0.5 ${accentBar}`} aria-hidden="true" />
              )}
              <div className="flex flex-col justify-between gap-2 w-full">
                <span className="flex items-center justify-between gap-2 w-full">
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      selected ? 'text-primary' : 'text-text-muted group-hover:text-text'
                    }`}
                  >
                    {label}
                  </span>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-lg border ${iconTone}`}>
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                </span>
                <span className="flex items-baseline justify-between gap-2 w-full">
                  <span className="text-2xl font-bold tabular-nums tracking-tight text-text">
                    {count?.toLocaleString() ?? '—'}
                  </span>
                  <ChevronRight
                    className={`size-3.5 shrink-0 transition-transform ${
                      selected
                        ? 'text-primary translate-x-0.5'
                        : 'text-text-muted group-hover:translate-x-0.5 group-hover:text-primary'
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
