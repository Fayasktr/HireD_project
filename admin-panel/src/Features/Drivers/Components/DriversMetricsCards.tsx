import React from 'react'
import { Users, UserCheck, ShieldAlert, Clock } from 'lucide-react'
import type { DriverDirectorySummary } from '../Types'

interface DriversMetricsCardsProps {
  summary: DriverDirectorySummary
  activeTab?: string
  onSelectTab?: (tab: string) => void
}

export const DriversMetricsCards: React.FC<DriversMetricsCardsProps> = ({
  summary,
  activeTab,
  onSelectTab,
}) => {
  const cards = [
    {
      id: 'ALL',
      label: 'Total Fleet Drivers',
      count: summary.totalDrivers,
      icon: Users,
      color: 'indigo',
      badge: 'Registered',
    },
    {
      id: 'ACTIVE',
      label: 'Active On-Duty Fleet',
      count: summary.activeCount,
      icon: UserCheck,
      color: 'emerald',
      badge: 'Ready for Trips',
    },
    {
      id: 'SUSPENDED',
      label: 'Suspended Accounts',
      count: summary.suspendedCount,
      icon: ShieldAlert,
      color: 'rose',
      badge: 'Restricted',
    },
    {
      id: 'IN_REVIEW',
      label: 'Onboarding Pipeline',
      count: summary.inReviewCount,
      icon: Clock,
      color: 'amber',
      badge: 'In Review',
    },
  ]

  const colorStyles: Record<string, { bg: string; text: string; iconBg: string }> = {
    indigo: { bg: 'bg-indigo-500/10', text: 'text-indigo-600', iconBg: 'bg-indigo-500/10' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', iconBg: 'bg-emerald-500/10' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-600', iconBg: 'bg-rose-500/10' },
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-600', iconBg: 'bg-amber-500/10' },
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        const isSelected = activeTab === card.id
        const style = colorStyles[card.color]

        return (
          <div
            key={card.id}
            onClick={() => onSelectTab?.(card.id)}
            className={`p-5 rounded-2xl bg-surface border transition-all cursor-pointer ${
              isSelected
                ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-sm'
                : 'border-border hover:border-gray-300'
            }`}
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
                {card.count.toLocaleString()}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
