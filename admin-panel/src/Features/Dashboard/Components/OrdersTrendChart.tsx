import React from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { TrendingUp, BarChart2, Activity } from 'lucide-react'
import type { OrderChartDataPoint, OrdersChartSummary } from '../Types'

interface OrdersTrendChartProps {
  points: OrderChartDataPoint[]
  summary: OrdersChartSummary
  filterLabel: string
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
    color: string
    payload: OrderChartDataPoint
  }>
  label?: string
}

const CustomDashboardTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null

  const point = payload[0]?.payload
  if (!point) return null

  const fulfillmentRate =
    point.totalOrders > 0
      ? Math.round((point.completedOrders / point.totalOrders) * 100)
      : 0

  return (
    <div className="min-w-[210px] rounded-xl border border-border bg-surface/95 p-3.5 shadow-xl backdrop-blur-md text-xs space-y-2.5">
      <div className="flex items-center justify-between border-b border-border/80 pb-2">
        <span className="font-bold text-text font-mono text-[11px]">{point.label || label}</span>
        <span className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">
          Slot: {point.slot}
        </span>
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#6F2794]" />
            <span className="text-text-muted font-medium">Total Orders:</span>
          </div>
          <span className="font-bold text-text font-mono">{point.totalOrders}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-text-muted font-medium">Completed:</span>
          </div>
          <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {point.completedOrders}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-text-muted font-medium">Pending:</span>
          </div>
          <span className="font-bold text-amber-600 dark:text-amber-400 font-mono">
            {point.pendingOrders}
          </span>
        </div>
      </div>

      <div className="pt-2 border-t border-border/80 flex items-center justify-between text-[11px]">
        <span className="text-text-muted">Fare Revenue:</span>
        <span className="font-bold text-primary font-mono">
          ₹{point.revenue.toLocaleString('en-IN')}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] text-text-muted">
        <span>Fulfillment:</span>
        <span className="font-semibold text-emerald-600">{fulfillmentRate}%</span>
      </div>
    </div>
  )
}

export const OrdersTrendChart: React.FC<OrdersTrendChartProps> = ({
  points,
  summary,
  filterLabel,
}) => {
  return (
    <div
      data-testid="orders-trend-chart"
      className="p-6 rounded-2xl bg-surface border border-border shadow-xs space-y-4"
    >
      {/* Chart Header & Metrics Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-text">
              Orders Volume & Transit Pacing
            </h2>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-page border border-border text-text-muted">
              {filterLabel}
            </span>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Operational trajectory comparing total orders placed against approved fulfillment.
          </p>
        </div>

        {/* Legend Pills */}
        <div className="flex items-center gap-3.5 text-xs font-semibold self-start sm:self-auto flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6F2794] inline-block shadow-2xs" />
            <span className="text-text-muted">Total Orders</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shadow-2xs" />
            <span className="text-text-muted">Completed / Approved</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block shadow-2xs" />
            <span className="text-text-muted">Received (Pending)</span>
          </div>
        </div>
      </div>

      {/* Recharts Responsive Area & Line Canvas */}
      <div data-testid="orders-chart-svg" className="w-full h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 12, right: 12, left: -16, bottom: 4 }}
          >
            <defs>
              {/* Brand Violet Gradient for Total Orders */}
              <linearGradient id="dashboardTotalOrdersGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6F2794" stopOpacity={0.32} />
                <stop offset="95%" stopColor="#6F2794" stopOpacity={0.0} />
              </linearGradient>

              {/* Emerald Gradient for Completed Orders */}
              <linearGradient id="dashboardCompletedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
              </linearGradient>

              {/* Amber Gradient for Pending Orders */}
              <linearGradient id="dashboardPendingGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />

            <XAxis
              dataKey="slot"
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
              dy={6}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#6F2794', fontSize: 11, fontWeight: 600 }}
              allowDecimals={false}
              width={36}
            />

            <Tooltip
              content={<CustomDashboardTooltip />}
              cursor={{ stroke: '#6F2794', strokeWidth: 1.5, strokeDasharray: '4 4' }}
            />

            {/* 1. Total Orders - Brand Violet (#6F2794) */}
            <Area
              type="monotone"
              dataKey="totalOrders"
              name="Total Orders"
              stroke="#6F2794"
              strokeWidth={2.5}
              fill="url(#dashboardTotalOrdersGradient)"
              isAnimationActive={true}
              animationDuration={800}
              activeDot={{
                r: 5.5,
                fill: '#FFFFFF',
                stroke: '#6F2794',
                strokeWidth: 2.5,
              }}
            />

            {/* 2. Completed / Approved Orders - Emerald (#10B981) */}
            <Area
              type="monotone"
              dataKey="completedOrders"
              name="Completed / Approved"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#dashboardCompletedGradient)"
              isAnimationActive={true}
              animationDuration={900}
              activeDot={{
                r: 5,
                fill: '#FFFFFF',
                stroke: '#10B981',
                strokeWidth: 2,
              }}
            />

            {/* 3. Received (Pending) Orders - Amber (#F59E0B) */}
            <Area
              type="monotone"
              dataKey="pendingOrders"
              name="Received (Pending)"
              stroke="#F59E0B"
              strokeWidth={2}
              strokeDasharray="4 4"
              fill="url(#dashboardPendingGradient)"
              isAnimationActive={true}
              animationDuration={1000}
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

      {/* Metric Highlights Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-border text-xs">
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-page border border-border">
          <Activity className="w-4 h-4 text-primary shrink-0" />
          <div>
            <span className="text-text-muted text-[11px] block">Peak Dispatch Window</span>
            <span className="font-bold text-text">
              {summary.peakSlot} ({summary.peakVolume} orders)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-page border border-border">
          <BarChart2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="text-text-muted text-[11px] block">Average Throughput</span>
            <span className="font-bold text-text">
              {summary.averageVolumePerSlot} orders / slot
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-page border border-border">
          <TrendingUp className="w-4 h-4 text-primary shrink-0" />
          <div>
            <span className="text-text-muted text-[11px] block">Window Freight Volume</span>
            <span className="font-bold text-text font-mono">
              ₹{summary.totalWindowRevenue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
