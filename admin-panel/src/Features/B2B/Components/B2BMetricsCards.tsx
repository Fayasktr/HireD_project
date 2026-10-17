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
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'ACTIVE',
      value: activeCompanies,
      subtitle: 'Able to place orders',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'INACTIVE',
      value: suspendedCompanies,
      subtitle: 'Cannot place new orders',
      icon: Ban,
      iconBg: 'bg-gray-100 text-gray-400',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-white rounded-2xl p-6 border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {card.label}
              </span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-3xl font-extrabold tracking-tight text-gray-900">
                {isLoading ? '...' : card.value}
              </span>
              <p className="text-xs text-gray-400 mt-1 font-normal">
                {card.subtitle}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
