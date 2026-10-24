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
      title: 'En Route (In Transit)',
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.title}
            className="p-5 rounded-2xl bg-surface border border-border flex items-center justify-between shadow-2xs hover:border-primary/30 transition-all"
          >
            <div>
              <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                {card.title}
              </span>
              <p className="text-2xl font-bold text-text mt-1">
                {isLoading ? '...' : card.value}
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-2xl ${card.bgColor} ${card.borderColor} border flex items-center justify-center shrink-0`}
            >
              <Icon className={`w-6 h-6 ${card.color}`} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
