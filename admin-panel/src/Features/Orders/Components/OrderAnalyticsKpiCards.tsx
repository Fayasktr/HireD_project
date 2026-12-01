import React from 'react'
import { Clock, CheckCircle2, CheckCheck, Sparkles } from 'lucide-react'
import type { OrderAnalyticsSummary } from '@/Features/Orders/Types'

export interface OrderAnalyticsKpiCardsProps {
  summary?: OrderAnalyticsSummary
  isLoading?: boolean
  isError?: boolean
}

export const OrderAnalyticsKpiCards: React.FC<OrderAnalyticsKpiCardsProps> = ({
  summary,
  isLoading = false,
  isError = false,
}) => {
  const showUnavailable = (isLoading || isError) && !summary

  return (
    <div
      data-testid="order-analytics-kpi-cards"
      aria-label="Order Lifecycle and Fulfillment Key Metrics"
      className="my-3 grid grid-cols-2 min-[527px]:grid-cols-4 gap-px rounded-xl border border-slate-200/90 bg-slate-200/80 overflow-hidden w-full"
    >
      {/* Metric 1: Pending Orders */}
      <div className="bg-white p-3 sm:p-3.5 transition-colors hover:bg-slate-50/80">
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-slate-500">
          <span className="truncate">Pending Orders</span>
          <Clock size={13} className="text-amber-500 shrink-0" />
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {showUnavailable ? '—' : (summary?.pendingOrders ?? 0).toLocaleString()}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400 truncate">
          {isError && !summary ? 'Unavailable' : 'Awaiting triage'}
        </div>
      </div>

      {/* Metric 2: Confirmed Orders */}
      <div className="bg-white p-3 sm:p-3.5 transition-colors hover:bg-slate-50/80">
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-slate-500">
          <span className="truncate">Confirmed Orders</span>
          <CheckCircle2 size={13} className="text-[#6F2794] shrink-0" />
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {showUnavailable ? '—' : (summary?.confirmedOrders ?? 0).toLocaleString()}
        </div>
        <div className="mt-0.5 text-[11px] font-medium text-purple-700 truncate">
          {isError && !summary ? (
            <span className="text-slate-400 font-normal">Unavailable</span>
          ) : summary && summary.trendPercentage > 0 ? (
            `↑ +${summary.trendPercentage}% volume surge`
          ) : (
            <span className="text-slate-400 font-normal">Ready for driver</span>
          )}
        </div>
      </div>

      {/* Metric 3: Completed Orders */}
      <div className="bg-white p-3 sm:p-3.5 transition-colors hover:bg-slate-50/80">
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-slate-500">
          <span className="truncate">Completed Orders</span>
          <CheckCheck size={13} className="text-emerald-600 shrink-0" />
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {showUnavailable ? '—' : (summary?.completedOrders ?? 0).toLocaleString()}
        </div>
        <div className="mt-0.5 text-[11px] text-emerald-700 truncate">
          {isError && !summary ? (
            <span className="text-slate-400">Unavailable</span>
          ) : (
            'Closed out'
          )}
        </div>
      </div>

      {/* Metric 4: Fulfillment Rate */}
      <div className="bg-white p-3 sm:p-3.5 transition-colors hover:bg-slate-50/80">
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-slate-500">
          <span className="truncate">Fulfillment Rate</span>
          <Sparkles size={13} className="text-blue-600 shrink-0" />
        </div>
        <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {showUnavailable ? '—' : `${summary?.fulfillmentRate ?? 0}%`}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400 truncate">
          {isError && !summary
            ? 'Unavailable'
            : `Peak: ${summary?.peakPeriod ? summary.peakPeriod.label : '—'}`}
        </div>
      </div>
    </div>
  )
}

export default OrderAnalyticsKpiCards
