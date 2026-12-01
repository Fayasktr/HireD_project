import React from 'react'
import { Users, UserCheck, ShieldAlert, Clock } from 'lucide-react'
import type { DriverDirectorySummary } from '../Types'

interface DriversMetricsCardsProps {
  summary?: Partial<DriverDirectorySummary> | Record<string, unknown> | null
}

export const DriversMetricsCards: React.FC<DriversMetricsCardsProps> = ({ summary }) => {
  const raw = summary as Record<string, unknown> | null | undefined

  const safeTotal =
    typeof summary?.totalDrivers === 'number'
      ? summary.totalDrivers
      : typeof raw?.total === 'number'
      ? (raw.total as number)
      : 0

  const safeActive =
    typeof summary?.activeCount === 'number'
      ? summary.activeCount
      : typeof raw?.active === 'number'
      ? (raw.active as number)
      : typeof raw?.activatedCount === 'number'
      ? (raw.activatedCount as number)
      : 0

  const safeSuspended =
    typeof summary?.suspendedCount === 'number'
      ? summary.suspendedCount
      : typeof raw?.suspended === 'number'
      ? (raw.suspended as number)
      : 0

  const safeInReview =
    typeof summary?.inReviewCount === 'number'
      ? summary.inReviewCount
      : typeof raw?.pendingReview === 'number'
      ? (raw.pendingReview as number)
      : typeof raw?.inReview === 'number'
      ? (raw.inReview as number)
      : 0

  const cards = [
    {
      id: 'ALL',
      label: 'Total Fleet Drivers',
      count: safeTotal,
      icon: Users,
      color: 'indigo',
      badge: 'Registered',
    },
    {
      id: 'ACTIVE',
      label: 'Active On-Duty Fleet',
      count: safeActive,
      icon: UserCheck,
      color: 'emerald',
      badge: 'Ready for Trips',
    },
    {
      id: 'SUSPENDED',
      label: 'Suspended Accounts',
      count: safeSuspended,
      icon: ShieldAlert,
      color: 'rose',
      badge: 'Restricted',
    },
    {
      id: 'IN_REVIEW',
      label: 'Onboarding Pipeline',
      count: safeInReview,
      icon: Clock,
      color: 'amber',
      badge: 'In Review',
    },
  ]

  const colorStyles: Record<string, { bg: string; text: string; iconBg: string }> = {
    indigo: { bg: 'bg-primary/10', text: 'text-primary', iconBg: 'bg-primary/10' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', iconBg: 'bg-emerald-500/10' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-600', iconBg: 'bg-rose-500/10' },
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-600', iconBg: 'bg-amber-500/10' },
  }

  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs select-none">
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-px bg-border">
        {cards.map((card) => {
          const Icon = card.icon
          const style = colorStyles[card.color]

          return (
            <div
              key={card.id}
              className="p-3.5 sm:p-4 bg-surface hover:bg-page/60 transition-colors flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-text-muted truncate group-hover:text-text transition-colors">
                  {card.label}
                </span>
                <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${style.iconBg} ${style.text}`}>
                  <Icon className="w-3 h-3" />
                </div>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <p className="text-xl sm:text-2xl font-bold text-text tabular-nums tracking-tight">
                  {(card.count ?? 0).toLocaleString()}
                </p>
                <span className={`text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${style.bg} ${style.text}`}>
                  {card.badge}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
