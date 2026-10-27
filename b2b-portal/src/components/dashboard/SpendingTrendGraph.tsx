/**
 * SpendingTrendGraph — Enterprise Corporate Spending & Trip Volume Analytics
 * Uses Recharts for high-performance vector rendering, smooth keyframe transitions,
 * dual-axis metrics (Bills/Spending vs Scheduled Trips), and responsive scaling.
 *
 * Adheres to:
 * - Single Responsibility Principle (SRP): Focuses strictly on rendering spending analytics.
 * - Open/Closed Principle (OCP): Easily extensible to other timeframes and currencies.
 */
import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Receipt,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useSpendingAnalytics } from '../../hooks/useSpendingAnalytics';
import { SpendingKpiCards } from './SpendingKpiCards';
import { formatCurrencyAxis, formatCurrencyINR } from '../../utils/spendingFormatters';
import type { SpendingTimeframe, SpendingDataPoint } from '../../types/spendingAnalytics.types';

const TIMEFRAME_OPTIONS: { id: SpendingTimeframe; label: string; subtext: string }[] = [
  { id: 'day', label: 'Day', subtext: 'Daily Spending' },
  { id: 'week', label: 'Week', subtext: 'Weekly Trends' },
  { id: 'month', label: 'Month', subtext: 'Monthly Invoices' },
  { id: 'year', label: 'Year', subtext: 'Annual Overview' },
];

/**
 * Custom Tooltip for Recharts rendering formatted bills and scheduled trip statistics
 */
const CustomSpendingTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) {
    return null;
  }

  const point = payload[0]?.payload as SpendingDataPoint;
  if (!point) return null;

  return (
    <div
      style={{
        background: 'linear-gradient(145deg, #2D0B44 0%, #1A0529 100%)',
        color: '#FFFFFF',
        borderRadius: '0.75rem',
        padding: '0.85rem 1.1rem',
        boxShadow: '0 20px 30px -5px rgba(45, 11, 68, 0.5), 0 8px 12px -6px rgba(45, 11, 68, 0.4), 0 0 0 1px rgba(111, 39, 148, 0.3)',
        border: '1px solid rgba(147, 51, 234, 0.4)',
        fontSize: '0.75rem',
        minWidth: '13.5rem',
        zIndex: 50,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          color: '#FAF5FF',
          borderBottom: '1px solid rgba(147, 51, 234, 0.25)',
          paddingBottom: '0.45rem',
          marginBottom: '0.55rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span>{point.fullDate || label}</span>
        <span
          style={{
            fontSize: '0.625rem',
            padding: '0.15rem 0.45rem',
            borderRadius: '0.35rem',
            backgroundColor: 'rgba(111, 39, 148, 0.55)',
            color: '#E9D5FF',
            border: '1px solid rgba(168, 85, 247, 0.35)',
            fontWeight: 600,
          }}
        >
          {point.tripsScheduled > 0 ? 'Recorded' : 'No Activity'}
        </span>
      </div>

      {/* Metric 1: Total Spending / Bills */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '0.4rem',
        }}
      >
        <span style={{ color: '#E9D5FF', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          <span
            style={{
              width: '0.5rem',
              height: '0.5rem',
              borderRadius: '9999px',
              backgroundColor: '#A855F7',
              boxShadow: '0 0 8px rgba(168, 85, 247, 0.6)',
              display: 'inline-block',
            }}
          />
          Billed Spending:
        </span>
        <strong style={{ color: '#FFFFFF', fontWeight: 700 }}>
          {formatCurrencyINR(point.spending)}
        </strong>
      </div>

      {/* Metric 2: Scheduled Trips */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '0.4rem',
        }}
      >
        <span style={{ color: '#BFDBFE', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          <span
            style={{
              width: '0.5rem',
              height: '0.5rem',
              borderRadius: '9999px',
              backgroundColor: '#3B82F6',
              boxShadow: '0 0 8px rgba(59, 130, 246, 0.6)',
              display: 'inline-block',
            }}
          />
          Trips Scheduled:
        </span>
        <strong style={{ color: '#FFFFFF', fontWeight: 700 }}>
          {point.tripsScheduled}
        </strong>
      </div>

      {/* Metric 3: Completed Trips */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          fontSize: '0.6875rem',
          color: '#DDD6FE',
          borderTop: '1px dashed rgba(147, 51, 234, 0.25)',
          paddingTop: '0.4rem',
          marginTop: '0.4rem',
        }}
      >
        <span>Completed Fulfillment:</span>
        <span style={{ color: '#34D399', fontWeight: 600 }}>
          {point.tripsCompleted} / {point.tripsScheduled}
        </span>
      </div>

      {/* Metric 4: Average Cost per Trip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          fontSize: '0.6875rem',
          color: '#DDD6FE',
          marginTop: '0.3rem',
        }}
      >
        <span>Avg Cost per Trip:</span>
        <span style={{ color: '#FCD34D', fontWeight: 600 }}>
          {formatCurrencyINR(point.avgCostPerTrip)}
        </span>
      </div>
    </div>
  );
};

export interface SpendingTrendGraphProps {
  timeframe?: SpendingTimeframe;
  onTimeframeChange?: (timeframe: SpendingTimeframe) => void;
}

export const SpendingTrendGraph: React.FC<SpendingTrendGraphProps> = ({
  timeframe: propTimeframe,
  onTimeframeChange,
}) => {
  const [internalTimeframe, setInternalTimeframe] = useState<SpendingTimeframe>('day');
  const activeTimeframe = propTimeframe ?? internalTimeframe;

  const handleTimeframeChange = (tf: SpendingTimeframe) => {
    if (onTimeframeChange) {
      onTimeframeChange(tf);
    } else {
      setInternalTimeframe(tf);
    }
  };

  const { data, isLoading, isError, refetch, isFetching } = useSpendingAnalytics(activeTimeframe);

  const points = data?.points || [];
  const summary = data?.summary;

  return (
    <section
      data-testid="corporate-spending-graph"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200"
      aria-label="Corporate Spending and Scheduled Trip Analytics"
    >
      {/* 1. Header & Timeframe Filters */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
              <Receipt size={16} />
            </div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Corporate Spend &amp; Scheduled Trips Overview
            </h2>
            <span className="hidden items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 sm:inline-flex">
              <Sparkles size={11} />
              Live Ledger Analytics
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Real-time breakdown of trip bills, total expenditure, and passenger dispatch volume.
          </p>
        </div>

        {/* Timeframe Selector Pill Group */}
        <div className="flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 p-1 sm:self-auto">
          {TIMEFRAME_OPTIONS.map((opt) => {
            const isSelected = activeTimeframe === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTimeframeChange(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  isSelected
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                }`}
                title={opt.subtext}
              >
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-50"
            title="Refresh analytics data"
            aria-label="Refresh spending analytics"
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin text-purple-700' : ''} />
          </button>
        </div>
      </div>

      {/* 2. Stats Cards for Active Timeframe */}
      <SpendingKpiCards summary={summary} isLoading={isLoading} variant="embedded" />

      {/* 3. Recharts Graph Canvas */}
      <div className="relative mt-2 w-full pt-1">
        {isLoading && points.length === 0 ? (
          <div className="flex h-72 w-full items-center justify-center rounded-xl bg-slate-50/50">
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <RefreshCw size={24} className="animate-spin text-purple-600" />
              <span className="text-xs font-medium">Loading ledger spending curves...</span>
            </div>
          </div>
        ) : isError ? (
          <div className="flex h-72 w-full flex-col items-center justify-center gap-2 rounded-xl bg-red-50/30 text-red-600">
            <p className="text-xs font-semibold">Unable to load spending curves.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs border border-slate-200 hover:bg-slate-50"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={points}
                margin={{ top: 12, right: 12, left: -4, bottom: 0 }}
              >
                <defs>
                  {/* Purple Gradient for Spending / Bills */}
                  <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6F2794" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6F2794" stopOpacity={0.0} />
                  </linearGradient>

                  {/* Blue Gradient for Scheduled Trips */}
                  <linearGradient id="tripsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                {/* Vector Grid Lines */}
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#F1F5F9"
                />

                {/* X Axis */}
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                  dy={6}
                />

                {/* Left Y Axis: Currency Bills / Spending */}
                <YAxis
                  yAxisId="spendAxis"
                  orientation="left"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6F2794', fontSize: 11, fontWeight: 600 }}
                  tickFormatter={formatCurrencyAxis}
                  width={52}
                />

                {/* Right Y Axis: Trips Scheduled */}
                <YAxis
                  yAxisId="tripAxis"
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#2563EB', fontSize: 11, fontWeight: 600 }}
                  tickFormatter={(val: number) => `${val}`}
                  width={34}
                />

                {/* Interactive Tooltip */}
                <Tooltip
                  content={<CustomSpendingTooltip />}
                  cursor={{ stroke: '#6F2794', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                />

                {/* Interactive Recharts Legend */}
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={32}
                  iconType="circle"
                  wrapperStyle={{
                    fontSize: '11px',
                    fontWeight: 600,
                    paddingBottom: '8px',
                  }}
                  formatter={(value: string) => {
                    if (value === 'spending') return 'Total Billed Spending (₹)';
                    if (value === 'tripsScheduled') return 'Trips Scheduled';
                    return value;
                  }}
                />

                {/* Primary Metric: Spending Area Curve */}
                <Area
                  yAxisId="spendAxis"
                  type="monotone"
                  dataKey="spending"
                  name="spending"
                  stroke="#6F2794"
                  strokeWidth={2.5}
                  fill="url(#spendGradient)"
                  isAnimationActive={true}
                  animationDuration={850}
                  animationEasing="ease-in-out"
                  activeDot={{
                    r: 5.5,
                    fill: '#FFFFFF',
                    stroke: '#6F2794',
                    strokeWidth: 2.5,
                  }}
                />

                {/* Secondary Metric: Scheduled Trips Line */}
                <Line
                  yAxisId="tripAxis"
                  type="monotone"
                  dataKey="tripsScheduled"
                  name="tripsScheduled"
                  stroke="#2563EB"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: '#2563EB', strokeWidth: 0 }}
                  activeDot={{
                    r: 5,
                    fill: '#FFFFFF',
                    stroke: '#2563EB',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={true}
                  animationDuration={1050}
                  animationEasing="ease-in-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

export default SpendingTrendGraph;
