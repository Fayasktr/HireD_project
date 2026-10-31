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
      className="my-3 grid grid-cols-2 min-[527px]:grid-cols-4 gap-2 sm:gap-2.5 w-full"
    >
      {/* Metric 1: Pending Orders */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-3 transition-all duration-200 hover:border-amber-300 hover:bg-amber-50/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Clock size={12} className="text-amber-500 shrink-0" />
            <span>Pending Orders</span>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800">
            Pending
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.pendingOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[10px] sm:text-[11px] font-medium text-slate-500">orders</span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-slate-500 truncate">
          {isError && !summary ? (
            <span className="text-slate-400">Unavailable</span>
          ) : (
            'Awaiting intake & triage'
          )}
        </div>
      </div>

      {/* Metric 2: Confirmed Orders */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-3 transition-all duration-200 hover:border-purple-300 hover:bg-purple-50/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <CheckCircle2 size={12} className="text-[#6F2794] shrink-0" />
            <span>Confirmed Orders</span>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800">
            Approved
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.confirmedOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[10px] sm:text-[11px] font-medium text-slate-500">orders</span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-purple-700 font-semibold truncate">
          {isError && !summary ? (
            <span className="text-slate-400 font-normal">Unavailable</span>
          ) : summary && summary.trendPercentage > 0 ? (
            `↑ +${summary.trendPercentage}% volume surge`
          ) : (
            'Vetted & ready for driver'
          )}
        </div>
      </div>

      {/* Metric 3: Completed Orders */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-3 transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <CheckCheck size={12} className="text-emerald-600 shrink-0" />
            <span>Completed Orders</span>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
            Fulfilled
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.completedOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[10px] sm:text-[11px] font-medium text-slate-500">fulfilled</span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-emerald-700 font-semibold truncate">
          {isError && !summary ? (
            <span className="text-slate-400 font-normal">Unavailable</span>
          ) : (
            'Dispatched & closed out'
          )}
        </div>
      </div>

      {/* Metric 4: Fulfillment Rate */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-3 transition-all duration-200 hover:border-blue-300 hover:bg-blue-50/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Sparkles size={12} className="text-blue-600 shrink-0" />
            <span>Fulfillment Rate</span>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-800">
            Efficiency
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : `${summary?.fulfillmentRate ?? 0}%`}
          </span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-slate-500 truncate">
          {isError && !summary ? (
            <span className="text-slate-400">Unavailable</span>
          ) : (
            `Peak: ${summary?.peakPeriod ? summary.peakPeriod.label : '—'}`
          )}
        </div>
      </div>
    </div>
  )
}

export default OrderAnalyticsKpiCards
