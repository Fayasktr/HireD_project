import React from 'react'
import { Building2, CheckCircle2, ShieldAlert, Percent } from 'lucide-react'

interface B2BMetricsCardsProps {
  totalCompanies?: number
  activeCompanies?: number
  suspendedCompanies?: number
  avgDriverSplit?: number
  isLoading?: boolean
}

export const B2BMetricsCards: React.FC<B2BMetricsCardsProps> = ({
  totalCompanies = 0,
  activeCompanies = 0,
  suspendedCompanies = 0,
  avgDriverSplit = 30,
  isLoading = false,
}) => {
  const cards = [
    {
      label: 'Corporate Partners',
      value: totalCompanies,
      icon: Building2,
      color: 'text-violet-600',
      bg: 'bg-violet-50 dark:bg-violet-950/40 border-violet-100 dark:border-violet-900',
    },
    {
      label: 'Active Accounts',
      value: activeCompanies,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-100 dark:border-emerald-900',
    },
    {
      label: 'Suspended Accounts',
      value: suspendedCompanies,
      icon: ShieldAlert,
      color: 'text-rose-600',
      bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-100 dark:border-rose-900',
    },
    {
      label: 'Avg Driver Split',
      value: `${avgDriverSplit.toFixed(1)}%`,
      icon: Percent,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-100 dark:border-indigo-900',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className={`p-4 rounded-xl border transition-all ${card.bg}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {card.label}
              </span>
              <div className={`p-2 rounded-lg bg-white/80 dark:bg-slate-900/80 shadow-xs ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isLoading ? '...' : card.value}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
