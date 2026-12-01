import React from 'react'
import { Building2, Users, Mail, PauseCircle, PowerOff } from 'lucide-react'

interface B2BMetricsCardsProps {
  totalCompanies?: number
  activeCompanies?: number
  inactiveCompanies?: number
  pendingCompanies?: number
  suspendedCompanies?: number
  isLoading?: boolean
}

export const B2BMetricsCards: React.FC<B2BMetricsCardsProps> = ({
  totalCompanies = 0,
  activeCompanies = 0,
  inactiveCompanies = 0,
  pendingCompanies = 0,
  suspendedCompanies = 0,
  isLoading = false,
}) => {
  const cards = [
    {
      label: 'TOTAL COMPANIES',
      value: totalCompanies,
      icon: Building2,
      iconBg: 'bg-info-bg text-primary border-info-border/70',
    },
    {
      label: 'ACTIVE',
      value: activeCompanies,
      icon: Users,
      iconBg: 'bg-info-bg text-primary border-info-border/70',
    },
    {
      label: 'INACTIVE',
      value: inactiveCompanies,
      icon: PowerOff,
      iconBg: 'bg-info-bg text-primary border-info-border/70',
    },
    {
      label: 'INVITED',
      value: pendingCompanies,
      icon: Mail,
      iconBg: 'bg-info-bg text-primary border-info-border/70',
    },
    {
      label: 'SUSPENDED',
      value: suspendedCompanies,
      icon: PauseCircle,
      iconBg: 'bg-info-bg text-primary border-info-border/70',
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.label}
            className="bg-surface rounded-2xl p-3 sm:p-4 border border-border shadow-2xs transition-all hover:shadow-xs flex items-center gap-2.5 sm:gap-3.5"
          >
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center shrink-0 ${card.iconBg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted block">
                {card.label}
              </span>
              <span className="text-xl font-extrabold tracking-tight text-text tabular-nums block leading-tight mt-0.5">
                {isLoading ? '...' : card.value}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
