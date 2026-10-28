/**
 * SpendingKpiCards — Corporate Financial & Trip Fulfillment Key Metric Cards
 *
 * Displays the 4 high-level corporate metrics:
 * 1. Total Billed Spending (with trend indicator)
 * 2. Trips Scheduled (with completed count)
 * 3. Avg Trip Cost (with corporate tariff indicator)
 * 4. Peak Expenditure (with peak interval tag)
 */
import React from 'react';
import {
  IndianRupee,
  CalendarDays,
  TrendingUp,
  Sparkles,
} from 'lucide-react';
import { formatCurrencyINR, formatNumberINR } from '../../utils/spendingFormatters';
import type { SpendingAnalyticsSummary } from '../../types/spendingAnalytics.types';

export interface SpendingKpiCardsProps {
  summary?: SpendingAnalyticsSummary;
  isLoading?: boolean;
  variant?: 'embedded' | 'standalone';
}

export const SpendingKpiCards: React.FC<SpendingKpiCardsProps> = ({
  summary,
  isLoading = false,
  variant = 'embedded',
}) => {
  const isEmbedded = variant === 'embedded';

  const containerClass = isEmbedded
    ? 'my-4 grid grid-cols-2 gap-3 sm:grid-cols-4 w-full'
    : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 w-full';

  const cardClass = isEmbedded
    ? 'rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:p-3.5 transition-all duration-200'
    : 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm';

  const labelClass = isEmbedded
    ? 'flex items-center gap-1.5 text-[11px] font-medium text-slate-500'
    : 'flex items-center gap-1.5 text-xs font-medium text-slate-500';

  const valueClass = isEmbedded
    ? 'text-base font-bold text-slate-900 sm:text-lg'
    : 'text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl';

  const subtextClass = isEmbedded
    ? 'text-[10px] text-slate-500 font-medium'
    : 'mt-2 text-xs font-medium text-slate-500';

  const trendClass = isEmbedded
    ? 'text-[10px] text-emerald-600 font-medium'
    : 'mt-2 text-xs font-semibold text-emerald-600 flex items-center gap-1';

  if (isLoading && !summary) {
    return (
      <div
        data-testid="spending-kpi-cards-loading"
        aria-label="Loading Corporate Metrics"
        className={containerClass}
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className={cardClass}>
            <div className={labelClass}>
              <div className="dashboard-shimmer h-3.5 w-3.5 rounded-full shrink-0" />
              <div className="dashboard-shimmer h-3 w-24 rounded" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <div className="dashboard-shimmer h-6 w-28 rounded sm:h-7" />
            </div>
            <div className="mt-2">
              <div className="dashboard-shimmer h-3 w-20 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="spending-kpi-cards"
      aria-label="Corporate Spending and Trip Fulfillment Key Metrics"
      className={containerClass}
    >
      {/* Metric 1: Total Billed Spending */}
      <div className={cardClass}>
        <div className={labelClass}>
          <IndianRupee size={isEmbedded ? 12 : 14} className="text-[#6F2794]" />
          <span>Total Billed Spending</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={valueClass}>
            {isLoading && !summary
              ? '—'
              : formatCurrencyINR(summary?.totalSpending ?? 0)}
          </span>
        </div>
        {summary && summary.trendPercentage !== 0 ? (
          <div className={trendClass}>
            <span>
              {summary.trendPercentage > 0
                ? `↑ +${summary.trendPercentage}% vs prior period`
                : `↓ ${Math.abs(summary.trendPercentage)}% vs prior period`}
            </span>
          </div>
        ) : null}
      </div>

      {/* Metric 2: Trips Scheduled */}
      <div className={cardClass}>
        <div className={labelClass}>
          <CalendarDays size={isEmbedded ? 12 : 14} className="text-blue-600" />
          <span>Trips Scheduled</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={valueClass}>
            {isLoading && !summary
              ? '—'
              : formatNumberINR(summary?.totalTripsScheduled ?? 0)}
          </span>
          <span className="text-xs text-slate-500">trips</span>
        </div>
        <div className={subtextClass}>
          {summary?.totalTripsCompleted ?? 0} completed
        </div>
      </div>

      {/* Metric 3: Avg Cost Per Trip */}
      <div className={cardClass}>
        <div className={labelClass}>
          <TrendingUp size={isEmbedded ? 12 : 14} className="text-amber-600" />
          <span>Avg Trip Cost</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={valueClass}>
            {isLoading && !summary
              ? '—'
              : formatCurrencyINR(summary?.averageCostPerTrip ?? 0)}
          </span>
        </div>
        <div className={subtextClass}>
          {summary && summary.totalTripsScheduled > 0 ? 'Standard corporate rate' : 'No trips recorded'}
        </div>
      </div>

      {/* Metric 4: Peak Expenditure */}
      <div className={cardClass}>
        <div className={labelClass}>
          <Sparkles size={isEmbedded ? 12 : 14} className="text-emerald-600" />
          <span>Peak Expenditure</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={`${valueClass} truncate`}>
            {isLoading && !summary
              ? '—'
              : formatCurrencyINR(summary?.peakPeriod?.amount ?? 0)}
          </span>
        </div>
        <div className={`${subtextClass} truncate block`}>
          Peak: {summary?.peakPeriod?.amount && summary.peakPeriod.amount > 0 ? summary.peakPeriod.label : 'None'}
        </div>
      </div>
    </div>
  );
};

export default SpendingKpiCards;
