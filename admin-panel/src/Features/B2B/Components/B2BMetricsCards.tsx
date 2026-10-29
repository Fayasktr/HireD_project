import React from 'react'
import { Folder, CheckCircle2, Ban } from 'lucide-react'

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
  isLoading = false,
}) => {
  const cards = [
    {
      label: 'TOTAL COMPANIES',
      value: totalCompanies,
      subtitle: 'Registered B2B partner companies',
      icon: Folder,
      iconBg: 'bg-primary/10 text-primary',
    },
    {
      label: 'ACTIVE',
      value: activeCompanies,
      subtitle: 'Able to place orders',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      label: 'INACTIVE',
      value: suspendedCompanies,
      subtitle: 'Cannot place new orders',
      icon: Ban,
      iconBg: 'bg-surface-muted text-text-muted',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-surface rounded-2xl p-5 border border-border shadow-2xs transition-all hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                {card.label}
              </span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold tracking-tight text-text">
                {isLoading ? '...' : card.value}
              </span>
              <p className="text-xs text-text-muted mt-1">{card.subtitle}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
