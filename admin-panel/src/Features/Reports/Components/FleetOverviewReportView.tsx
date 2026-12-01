import { Truck, CheckCircle2, AlertOctagon, Clock, Users, Gauge, TrendingUp } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import type { TripsSummaryReportResponse } from '../Types'

interface FleetOverviewReportViewProps {
  data?: TripsSummaryReportResponse
  isLoading?: boolean
}

export function FleetOverviewReportView({ data, isLoading }: FleetOverviewReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">Loading fleet operational telemetry...</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No operational telemetry available for selected date.
      </div>
    )
  }

  const { overview, hourlyActivity, statusDistribution } = data

  const kpis = [
    {
      label: 'Today Orders Placed',
      value: overview.todayOrders,
      icon: Truck,
      color: 'text-primary',
      bg: 'bg-primary/10',
      border: 'border-primary/20',
    },
    {
      label: 'In-Transit Freight',
      value: overview.inTransitCount,
      icon: Clock,
      color: 'text-blue-600',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
    },
    {
      label: 'Dispatched & Assigned',
      value: overview.assignedCount,
      icon: Users,
      color: 'text-purple-600',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
    },
    {
      label: 'Completed Today',
      value: overview.completedToday,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
    },
    {
      label: 'Cancelled / Missed',
      value: overview.cancelledToday + overview.missedToday,
      icon: AlertOctagon,
      color: 'text-rose-600',
      bg: 'bg-rose-500/10',
      border: 'border-rose-500/20',
    },
    {
      label: 'Fleet Utilization Rate',
      value: `${overview.fleetUtilizationRate}%`,
      sub: `${overview.activeDriversOnline} of ${overview.totalFleetSize} drivers active`,
      icon: Gauge,
      color: 'text-amber-600',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
    },
  ]

  // Find peak hour (only if orders placed > 0)
  const peakSlot = [...hourlyActivity].sort((a, b) => {
    const aOrders = a.ordersPlaced ?? a.ordersCount ?? 0
    const bOrders = b.ordersPlaced ?? b.ordersCount ?? 0
    return bOrders - aOrders
  })[0]

  const chartData = hourlyActivity.map((slot) => ({
    hour: slot.hour,
    orders: slot.ordersPlaced ?? slot.ordersCount ?? 0,
    completed: slot.completed ?? slot.completedCount ?? 0,
    inTransit: slot.inTransit ?? slot.inTransitCount ?? 0,
  }))

  const activeSlots = chartData.filter((d) => d.orders > 0 || d.completed > 0 || d.inTransit > 0)
  const peakOrders = peakSlot ? (peakSlot.ordersPlaced ?? peakSlot.ordersCount ?? 0) : 0

  return (
    <div className="space-y-6">
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className="p-3.5 sm:p-4 rounded-2xl bg-surface border border-border shadow-2xs flex items-center gap-3 hover:border-border/80 transition-all"
            >
              <div className={`w-10 h-10 rounded-full ${kpi.bg} ${kpi.border} border flex items-center justify-center shrink-0`}>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-text-muted block truncate">{kpi.label}</span>
                <span className="text-lg sm:text-xl font-bold text-text tracking-tight tabular-nums block leading-tight mt-0.5">
                  {kpi.value}
                </span>
                {kpi.sub && (
                  <p className="text-[11px] text-text-muted mt-0.5 leading-snug truncate">{kpi.sub}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Distribution Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-border/80">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-text">Hourly Rush & Delivery Pacing</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-info-bg text-primary border border-info-border">
                    24h Pacing
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-0.5">Hourly order intake and completion progress</p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs font-mono font-medium px-2.5 py-1 rounded-lg bg-page border border-border text-text">
                  Avg {overview.avgDurationMinutes}m / trip
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E4EE" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#6E687A' }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#6E687A' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid #E8E4EE',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="orders" name="Orders Placed" fill="#6F2794" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="inTransit" name="In Transit" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {activeSlots.length > 0 && (
              <div className="mt-4 pt-3 border-t border-border/70">
                <span className="text-[11px] font-semibold text-text-muted block mb-2">Active Hours</span>
                <div className="flex flex-wrap gap-1.5">
                  {activeSlots.map((slot) => {
                    const isPeak = Boolean(peakOrders > 0 && slot.hour === peakSlot?.hour)
                    return (
                      <span
                        key={slot.hour}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border font-medium ${
                          isPeak
                            ? 'bg-warning-bg text-warning-text border-warning-border font-semibold'
                            : 'bg-page text-text border-border'
                        }`}
                      >
                        <span className="font-mono">{slot.hour}</span>
                        <span className="text-text-muted">· {slot.orders} orders</span>
                        {isPeak && <span className="text-[9px] uppercase font-bold">Peak</span>}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border mt-4 flex items-center justify-between text-xs text-text-muted">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <span>Higher completion progress indicates rapid order delivery.</span>
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-primary" /> Orders
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" /> Active
              </span>
            </div>
          </div>
        </div>

        {/* Status Distribution */}
        <div className="p-5 rounded-2xl bg-surface border border-border shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-text mb-1">Trip Status Breakdown</h3>
            <p className="text-xs text-text-muted mb-4">Volume distribution across operational lifecycle</p>

            <div className="space-y-4">
              {statusDistribution.map((item) => {
                const getStatusInfo = (status: string) => {
                  switch (status) {
                    case 'CLOSED':
                      return { label: 'Closed (Completed)', color: 'bg-emerald-500', text: 'text-emerald-700' }
                    case 'ONGOING':
                      return { label: 'Active', color: 'bg-blue-500', text: 'text-blue-700' }
                    case 'ASSIGNED':
                      return { label: 'Assigned', color: 'bg-purple-500', text: 'text-purple-700' }
                    default:
                      return { label: 'Cancelled', color: 'bg-rose-500', text: 'text-rose-700' }
                  }
                }
                const info = getStatusInfo(item.status)

                return (
                  <div key={item.status} className="p-3 rounded-xl bg-page border border-border/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text">{item.status}</span>
                        <span className="text-[11px] text-text-muted">({info.label})</span>
                      </div>
                      <span className="font-mono font-semibold text-text">
                        {item.count} <span className="text-text-muted text-[11px]">({item.percentage}%)</span>
                      </span>
                    </div>
                    <div className="w-full bg-surface rounded-full h-2 overflow-hidden border border-border/40">
                      <div
                        className={`h-full rounded-full transition-all ${info.color}`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-border mt-6">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Date Scope:</span>
              <span className="font-mono font-bold text-text bg-page px-2 py-0.5 rounded border border-border">
                {data.date}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
