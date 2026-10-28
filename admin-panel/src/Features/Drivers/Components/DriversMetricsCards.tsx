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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        const style = colorStyles[card.color]

        return (
          <div
            key={card.id}
            className="p-5 rounded-2xl bg-surface border border-border shadow-2xs select-none"
          >
            <div className="flex items-center justify-between">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${style.iconBg} ${style.text}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>
                {card.badge}
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-text mt-1">
                {(card.count ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
