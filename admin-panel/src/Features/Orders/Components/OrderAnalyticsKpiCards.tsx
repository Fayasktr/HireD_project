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
      className="my-3 grid grid-cols-2 gap-3 sm:grid-cols-4 w-full"
    >
      {/* Metric 1: Pending Orders */}
      <div className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
        isError && !summary
          ? 'border-rose-200/70 bg-rose-50/20'
          : 'border-slate-200/90 bg-slate-50/80 hover:border-amber-300 hover:bg-amber-50/20'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Clock size={13} className="text-amber-500 shrink-0" />
            <span>Pending Orders</span>
          </div>
          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
            isError && !summary ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
          }`}>
            {isError && !summary ? 'Sync Error' : 'Pending'}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.pendingOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-slate-500">orders</span>
        </div>
        <div className="mt-1 text-[10px] font-medium text-slate-500 truncate">
          {isError && !summary ? (
            <span className="text-rose-600">Unavailable</span>
          ) : (
            'Awaiting intake & triage'
          )}
        </div>
      </div>

      {/* Metric 2: Confirmed Orders */}
      <div className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
        isError && !summary
          ? 'border-rose-200/70 bg-rose-50/20'
          : 'border-slate-200/90 bg-slate-50/80 hover:border-purple-300 hover:bg-purple-50/20'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <CheckCircle2 size={13} className="text-[#6F2794] shrink-0" />
            <span>Confirmed Orders</span>
          </div>
          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
            isError && !summary ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-purple-800'
          }`}>
            {isError && !summary ? 'Sync Error' : 'Approved'}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.confirmedOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-slate-500">orders</span>
        </div>
        <div className="mt-1 text-[10px] font-medium text-purple-700 font-semibold truncate">
          {isError && !summary ? (
            <span className="text-rose-600 font-normal">Unavailable</span>
          ) : summary && summary.trendPercentage > 0 ? (
            `↑ +${summary.trendPercentage}% volume surge`
          ) : (
            'Vetted & ready for driver'
          )}
        </div>
      </div>

      {/* Metric 3: Completed Orders */}
      <div className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
        isError && !summary
          ? 'border-rose-200/70 bg-rose-50/20'
          : 'border-slate-200/90 bg-slate-50/80 hover:border-emerald-300 hover:bg-emerald-50/20'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <CheckCheck size={13} className="text-emerald-600 shrink-0" />
            <span>Completed Orders</span>
          </div>
          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
            isError && !summary ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'
          }`}>
            {isError && !summary ? 'Sync Error' : 'Fulfilled'}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : (summary?.completedOrders ?? 0).toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-slate-500">fulfilled</span>
        </div>
        <div className="mt-1 text-[10px] font-medium text-emerald-700 font-semibold truncate">
          {isError && !summary ? (
            <span className="text-rose-600 font-normal">Unavailable</span>
          ) : (
            'Dispatched & closed out'
          )}
        </div>
      </div>

      {/* Metric 4: Fulfillment Rate */}
      <div className={`rounded-xl border p-3 sm:p-3.5 transition-all duration-200 ${
        isError && !summary
          ? 'border-rose-200/70 bg-rose-50/20'
          : 'border-slate-200/90 bg-slate-50/80 hover:border-blue-300 hover:bg-blue-50/20'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Sparkles size={13} className="text-blue-600 shrink-0" />
            <span>Fulfillment Rate</span>
          </div>
          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
            isError && !summary ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-800'
          }`}>
            {isError && !summary ? 'Sync Error' : 'Efficiency'}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {showUnavailable ? '—' : `${summary?.fulfillmentRate ?? 0}%`}
          </span>
        </div>
        <div className="mt-1 text-[10px] font-medium text-slate-500 truncate">
          {isError && !summary ? (
            <span className="text-rose-600">Unavailable</span>
          ) : (
            `Peak: ${summary?.peakPeriod ? summary.peakPeriod.label : '—'}`
          )}
        </div>
      </div>
    </div>
  )
}

export default OrderAnalyticsKpiCards
