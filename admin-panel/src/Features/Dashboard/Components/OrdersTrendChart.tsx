import React, { useState } from 'react'
import { TrendingUp, BarChart2, Activity } from 'lucide-react'
import type { OrderChartDataPoint, OrdersChartSummary } from '../Types'

interface OrdersTrendChartProps {
  points: OrderChartDataPoint[]
  summary: OrdersChartSummary
  filterLabel: string
}

export const OrdersTrendChart: React.FC<OrdersTrendChartProps> = ({
  points,
  summary,
  filterLabel,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const width = 800
  const height = 260
  const paddingX = 45
  const paddingTop = 30
  const paddingBottom = 45

  const chartWidth = width - paddingX * 2
  const chartHeight = height - paddingTop - paddingBottom

  // Compute maximum orders value for Y-axis scaling
  const maxVal = Math.max(
    5,
    ...points.map((p) => Math.max(p.totalOrders, p.completedOrders, p.pendingOrders))
  )
  const yTicks = [0, Math.ceil(maxVal * 0.33), Math.ceil(maxVal * 0.66), maxVal]

  // Coordinate mapping helper
  const getX = (index: number) => {
    if (points.length <= 1) return paddingX + chartWidth / 2
    return paddingX + (index / (points.length - 1)) * chartWidth
  }

  const getY = (val: number) => {
    return paddingTop + chartHeight - (val / maxVal) * chartHeight
  }

  // Generate SVG path for Total Orders
  const totalPathData = points.reduce((acc, point, i) => {
    const x = getX(i)
    const y = getY(point.totalOrders)
    if (i === 0) return `M ${x} ${y}`
    // Smooth Bezier curve between points
    const prevX = getX(i - 1)
    const prevY = getY(points[i - 1].totalOrders)
    const midX = (prevX + x) / 2
    return `${acc} C ${midX} ${prevY}, ${midX} ${y}, ${x} ${y}`
  }, '')

  // Area path for gradient fill
  const areaPathData = points.length > 0
    ? `${totalPathData} L ${getX(points.length - 1)} ${paddingTop + chartHeight} L ${getX(0)} ${paddingTop + chartHeight} Z`
    : ''

  // Completed orders line path
  const completedPathData = points.reduce((acc, point, i) => {
    const x = getX(i)
    const y = getY(point.completedOrders)
    if (i === 0) return `M ${x} ${y}`
    const prevX = getX(i - 1)
    const prevY = getY(points[i - 1].completedOrders)
    const midX = (prevX + x) / 2
    return `${acc} C ${midX} ${prevY}, ${midX} ${y}, ${x} ${y}`
  }, '')

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null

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
        <div className="flex items-center gap-3.5 text-xs font-semibold self-start sm:self-auto">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block shadow-2xs" />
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

      {/* SVG Interactive Chart Canvas */}
      <div className="relative w-full overflow-hidden">
        <svg
          data-testid="orders-chart-svg"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-64 select-none"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Linear Gradient for Total Orders Area */}
            <linearGradient id="orderAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.32" />
              <stop offset="80%" stopColor="#6366F1" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </linearGradient>

            {/* Pattern grid lines */}
            <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.15" />
            </filter>
          </defs>

          {/* Horizontal Grid lines and Y-axis labels */}
          {yTicks.map((tickVal) => {
            const y = getY(tickVal)
            return (
              <g key={tickVal} className="text-text-muted">
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={paddingX - 12}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#94A3B8"
                  fontFamily="Inter, sans-serif"
                >
                  {tickVal}
                </text>
              </g>
            )
          })}

          {/* Area Gradient Fill */}
          {areaPathData && (
            <path d={areaPathData} fill="url(#orderAreaGradient)" />
          )}

          {/* Completed Orders Line */}
          {completedPathData && (
            <path
              d={completedPathData}
              fill="none"
              stroke="#10B981"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 2"
            />
          )}

          {/* Total Orders Curve Line */}
          {totalPathData && (
            <path
              d={totalPathData}
              fill="none"
              stroke="#4F46E5"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Interactive Vertical Hover Guides & Data Points */}
          {points.map((p, idx) => {
            const x = getX(idx)
            const yTotal = getY(p.totalOrders)
            const isHovered = hoveredIndex === idx

            return (
              <g key={p.slot || idx}>
                {/* Invisible hover capture bar */}
                <rect
                  x={x - (chartWidth / (points.length || 1)) / 2}
                  y={paddingTop}
                  width={chartWidth / (points.length || 1)}
                  height={chartHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />

                {/* Highlight vertical rule when hovered */}
                {isHovered && (
                  <line
                    x1={x}
                    y1={paddingTop}
                    x2={x}
                    y2={paddingTop + chartHeight}
                    stroke="#6366F1"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Point circle indicator */}
                <circle
                  cx={x}
                  cy={yTotal}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#FFFFFF"
                  stroke="#4F46E5"
                  strokeWidth={isHovered ? 2.5 : 2}
                  className="transition-all pointer-events-none"
                />

                {/* X-axis tick label */}
                <text
                  x={x}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                  fontWeight={isHovered ? '700' : '500'}
                  fill={isHovered ? '#1E293B' : '#64748B'}
                >
                  {p.slot}
                </text>
              </g>
            )
          })}
        </svg>

        {/* Hover Tooltip Overlay Card */}
        {activePoint && (
          <div
            className="absolute top-3 right-3 bg-slate-900/95 text-white backdrop-blur-md p-3.5 rounded-xl shadow-xl border border-slate-700/80 text-xs space-y-1.5 z-10 pointer-events-none animate-in fade-in zoom-in-95 duration-150"
            style={{ minWidth: '180px' }}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1">
              <span className="font-mono font-bold text-slate-300 text-[11px]">
                {activePoint.label}
              </span>
              <span className="text-[10px] uppercase font-bold text-indigo-400">Time Slot</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                Total Orders:
              </span>
              <span className="font-bold text-white font-mono">{activePoint.totalOrders}</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Approved:
              </span>
              <span className="font-bold text-emerald-400 font-mono">
                {activePoint.completedOrders}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Pending:
              </span>
              <span className="font-bold text-amber-400 font-mono">
                {activePoint.pendingOrders}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-1 text-xs">
              <span className="text-slate-400">Fare Volume:</span>
              <span className="font-bold text-emerald-300 font-mono">
                ₹{activePoint.revenue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Metric Highlights Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-border text-xs">
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-page border border-border">
          <Activity className="w-4 h-4 text-indigo-600 shrink-0" />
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
