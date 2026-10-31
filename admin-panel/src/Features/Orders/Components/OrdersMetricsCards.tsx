import React from 'react'
import { Inbox, Clock, CheckCircle2, Truck, XCircle } from 'lucide-react'
import type { OrderSummary } from '@/Features/Orders/Types'

interface OrdersMetricsCardsProps {
  summary: OrderSummary
}

export const OrdersMetricsCards: React.FC<OrdersMetricsCardsProps> = ({ summary }) => {
  const cards = [
    {
      id: 'TOTAL',
      label: 'Total Orders',
      count: summary.totalOrders,
      icon: Inbox,
      iconBg: 'bg-indigo-100 text-indigo-700',
    },
    {
      id: 'RECEIVED',
      label: 'New Orders',
      count: summary.received,
      icon: Clock,
      iconBg: 'bg-amber-100 text-amber-700',
      badge: summary.received > 0 ? 'Pending' : undefined,
    },
    {
      id: 'ACCEPTED',
      label: 'Confirmed',
      count: summary.accepted,
      icon: CheckCircle2,
      iconBg: 'bg-blue-100 text-blue-700',
    },
    {
      id: 'ASSIGNED',
      label: 'Assigned',
      count: summary.assigned,
      icon: Truck,
      iconBg: 'bg-emerald-100 text-emerald-700',
    },
    {
      id: 'REJECTED',
      label: 'Declined',
      count: summary.rejected,
      icon: XCircle,
      iconBg: 'bg-rose-100 text-rose-700',
    },
  ]

  return (
    <div className="grid grid-cols-2 min-[527px]:grid-cols-5 gap-2 sm:gap-2.5">
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <div
            key={card.id}
            className="bg-surface border border-border p-2.5 sm:p-3 rounded-xl shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-text-muted">
                {card.label}
              </span>
              <div
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
            </div>

            <div className="flex items-baseline justify-between mt-0.5">
              <span className="text-lg sm:text-xl font-bold text-text">
                {card.count}
              </span>
              {card.badge && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {card.badge}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
