import React from 'react'
import { Truck, Clock, Navigation, CheckCircle2 } from 'lucide-react'
import type { TripsSummary } from '../Types'

interface TripsMetricsCardsProps {
  summary?: TripsSummary
  isLoading?: boolean
}

export const TripsMetricsCards: React.FC<TripsMetricsCardsProps> = ({
  summary,
  isLoading,
}) => {
  const cards = [
    {
      title: 'Total Active Trips',
      value: summary?.totalTrips ?? 0,
      icon: Truck,
      color: 'text-primary',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-200',
    },
    {
      title: 'Unassigned Queue',
      value: summary?.unassignedCount ?? 0,
      icon: Clock,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-200',
    },
    {
      title: 'Active Trips',
      value: summary?.inTransitCount ?? 0,
      icon: Navigation,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200',
    },
    {
      title: 'Completed Today',
      value: summary?.completedTodayCount ?? 0,
      icon: CheckCircle2,
      color: 'text-gray-700',
      bgColor: 'bg-gray-100',
      borderColor: 'border-gray-200',
    },
  ]

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.title}
            className="p-2.5 sm:p-5 rounded-xl sm:rounded-2xl bg-surface border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 sm:gap-2 shadow-2xs hover:border-primary/30 transition-all min-w-0"
          >
            <div className="min-w-0 flex-1">
              <span className="text-[9px] sm:text-[11px] font-semibold text-text-muted uppercase tracking-wider block truncate">
                {card.title}
              </span>
              <p className="text-base sm:text-2xl font-bold text-text mt-0.5 sm:mt-1">
                {isLoading ? '...' : card.value}
              </p>
            </div>
            <div
              className={`w-7 h-7 sm:w-12 sm:h-12 rounded-lg sm:rounded-2xl ${card.bgColor} ${card.borderColor} border flex items-center justify-center shrink-0`}
            >
              <Icon className={`w-3.5 h-3.5 sm:w-6 sm:h-6 ${card.color}`} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
