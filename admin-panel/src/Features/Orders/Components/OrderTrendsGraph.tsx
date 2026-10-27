import React, { useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Sparkles, RefreshCw, Layers, AlertTriangle } from 'lucide-react'
import { useOrderAnalytics } from '@/Features/Orders/Hooks/UseOrderQueries'
import { OrderAnalyticsKpiCards } from './OrderAnalyticsKpiCards'
import type { OrderAnalyticsTimeframe, OrderAnalyticsPoint } from '@/Features/Orders/Types'

const TIMEFRAME_OPTIONS: { id: OrderAnalyticsTimeframe; label: string; subtext: string }[] = [
  { id: 'DAY', label: 'Day', subtext: 'Hourly 24-hr breakdown' },
  { id: 'WEEK', label: 'Week', subtext: 'Rolling 7-day intake' },
  { id: 'MONTH', label: 'Month', subtext: 'Weekly aggregates' },
  { id: 'YEAR', label: 'Year', subtext: '12-month fulfillment trends' },
]

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
    color: string
    payload: OrderAnalyticsPoint
  }>
  label?: string
}

const CustomOrderTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null

  const point = payload[0]?.payload
  if (!point) return null

  const completionPct = point.total > 0 ? Math.round((point.completed / point.total) * 100) : 0

  return (
    <div className="min-w-56 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
        <span className="font-bold text-slate-800">{label}</span>
        <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700">
          Total: {point.total}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#6F2794]" />
            <span className="text-slate-600 font-medium">Confirmed</span>
          </div>
          <span className="font-bold text-slate-900">{point.confirmed}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-slate-600 font-medium">Pending Triage</span>
          </div>
          <span className="font-bold text-slate-900">{point.pending}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-slate-600 font-medium">Completed</span>
          </div>
          <span className="font-bold text-slate-900">{point.completed}</span>
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span>Fulfillment Efficiency:</span>
        <span className="font-bold text-emerald-600">{completionPct}%</span>
      </div>
    </div>
  )
}

export const OrderTrendsGraph: React.FC = () => {
  const [activeTimeframe, setActiveTimeframe] = useState<OrderAnalyticsTimeframe>('WEEK')

  const { data, isLoading, isError, refetch, isFetching } = useOrderAnalytics(activeTimeframe)

  const summary = data?.summary
  const points = data?.points || []

  return (
    <section
      data-testid="order-trends-graph-section"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs transition-all duration-200"
    >
      {/* 1. Header Bar: Title, Subtitle, & Timeframe Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100/70 text-[#6F2794]">
              <Layers size={16} />
            </div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Order Intake &amp; Fulfillment Trends
            </h2>
            <span className="hidden items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 sm:inline-flex">
              <Sparkles size={11} />
              Live Fleet Analytics
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Real-time multi-series breakdown of pending requests, confirmed schedules, and completed trips.
          </p>
        </div>

        {/* Timeframe Selector Pill Group */}
        <div className="flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 p-1 sm:self-auto">
          {TIMEFRAME_OPTIONS.map((opt) => {
            const isSelected = activeTimeframe === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveTimeframe(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-[#6F2794] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                }`}
                title={opt.subtext}
              >
                {opt.label}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
            title="Refresh order analytics"
            aria-label="Refresh order analytics"
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin text-purple-700' : ''} />
          </button>
        </div>
      </div>

      {/* 2. Embedded Stats Cards for Active Timeframe */}
      <OrderAnalyticsKpiCards summary={summary} isLoading={isLoading} isError={isError} />

      {/* 3. Recharts Graph Canvas */}
      <div className="relative mt-2 w-full pt-1">
        {isLoading && points.length === 0 ? (
          <div className="flex h-72 w-full items-center justify-center rounded-xl bg-slate-50/50">
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <RefreshCw size={24} className="animate-spin text-[#6F2794]" />
              <span className="text-xs font-medium">Loading fleet order curves...</span>
            </div>
          </div>
        ) : isError ? (
          <div
            data-testid="order-analytics-error-state"
            className="flex h-72 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-rose-200/90 bg-gradient-to-b from-rose-50/40 via-slate-50/50 to-purple-50/30 p-6 text-center sm:h-80 shadow-xs transition-all duration-200"
          >
            {/* Visual Icon Badge with Status Pulse */}
            <div className="relative mb-3 flex items-center justify-center">
              <div className="absolute -inset-1.5 rounded-2xl bg-rose-200/40 blur-xs" />
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-white shadow-xs">
                <AlertTriangle className="h-6 w-6 text-rose-600" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-rose-500" />
              </span>
            </div>

            {/* Error Pill Badge */}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-100/70 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Telemetry Sync Roadblock
            </span>

            {/* Title and Contextual Message */}
            <h4 className="mt-2 text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              Unable to Load Order Trend Curves
            </h4>
            <p className="mt-1 max-w-sm text-xs text-slate-500 leading-relaxed font-normal">
              An unexpected roadblock occurred while synchronizing fleet order progression curves for this timeframe. Check your network or retry.
            </p>

            {/* Themed Action Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6F2794] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5E207E] active:scale-95 transition-all duration-150 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
                <span>{isFetching ? 'Retrying Connection...' : 'Retry Analytics'}</span>
              </button>

              {activeTimeframe !== 'DAY' && (
                <button
                  type="button"
                  onClick={() => setActiveTimeframe('DAY')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer"
                >
                  <span>Switch to Day View</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={points}
                margin={{ top: 12, right: 12, left: -10, bottom: 0 }}
              >
                <defs>
                  {/* Royal Violet Gradient for Confirmed Orders */}
                  <linearGradient id="confirmedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6F2794" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6F2794" stopOpacity={0.0} />
                  </linearGradient>

                  {/* Emerald Gradient for Completed Orders */}
                  <linearGradient id="completedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>

                  {/* Amber Gradient for Pending Orders */}
                  <linearGradient id="pendingGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                {/* Subtle Grid Lines */}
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

                {/* Y Axis: Order Volume */}
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6F2794', fontSize: 11, fontWeight: 600 }}
                  tickFormatter={(val: number) => `${val}`}
                  width={34}
                />

                {/* Interactive Tooltip */}
                <Tooltip
                  content={<CustomOrderTooltip />}
                  cursor={{ stroke: '#6F2794', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                />

                {/* Legend */}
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
                    if (value === 'confirmed') return 'Confirmed Orders'
                    if (value === 'completed') return 'Completed Orders'
                    if (value === 'pending') return 'Pending Orders'
                    return value
                  }}
                />

                {/* 1. Confirmed Orders (Primary Royal Violet Area) */}
                <Area
                  type="monotone"
                  dataKey="confirmed"
                  name="confirmed"
                  stroke="#6F2794"
                  strokeWidth={2.5}
                  fill="url(#confirmedGradient)"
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

                {/* 2. Completed Orders (Emerald Area) */}
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="completed"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#completedGradient)"
                  isAnimationActive={true}
                  animationDuration={950}
                  animationEasing="ease-in-out"
                  activeDot={{
                    r: 5,
                    fill: '#FFFFFF',
                    stroke: '#10B981',
                    strokeWidth: 2,
                  }}
                />

                {/* 3. Pending Orders (Amber Line/Area) */}
                <Area
                  type="monotone"
                  dataKey="pending"
                  name="pending"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#pendingGradient)"
                  isAnimationActive={true}
                  animationDuration={1050}
                  animationEasing="ease-in-out"
                  activeDot={{
                    r: 5,
                    fill: '#FFFFFF',
                    stroke: '#F59E0B',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  )
}

export default OrderTrendsGraph
