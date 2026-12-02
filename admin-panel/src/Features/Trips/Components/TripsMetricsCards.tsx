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
    <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs">
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-px bg-border">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.title}
              className="p-3.5 sm:p-4 bg-surface hover:bg-page/60 transition-colors flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-[11px] font-semibold text-text-muted uppercase tracking-wider block group-hover:text-text transition-colors">
                  {card.title}
                </span>
                <Icon className={`w-3.5 h-3.5 ${card.color} shrink-0 opacity-80 group-hover:opacity-100 transition-opacity`} />
              </div>
              <p className="text-xl sm:text-2xl font-bold text-text mt-2 tabular-nums tracking-tight">
                {isLoading ? '...' : card.value}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
