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
    <div className="grid grid-cols-2 min-[527px]:grid-cols-3 gap-2 sm:gap-2.5">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-surface rounded-xl p-2.5 sm:p-3.5 border border-border shadow-2xs transition-all hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-text-muted">
                {card.label}
              </span>
              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center ${card.iconBg}`}>
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="mt-2 sm:mt-2.5">
              <span className="text-lg sm:text-xl font-bold tracking-tight text-text">
                {isLoading ? '...' : card.value}
              </span>
              <p className="text-[10px] sm:text-xs text-text-muted mt-0.5 truncate">{card.subtitle}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
