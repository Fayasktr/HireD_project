import { Truck, CheckCircle2, AlertOctagon, Clock, Users, Gauge, TrendingUp } from 'lucide-react'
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
    const aOrders = a.ordersPlaced ?? (a as any).ordersCount ?? 0
    const bOrders = b.ordersPlaced ?? (b as any).ordersCount ?? 0
    return bOrders - aOrders
  })[0]

  return (
    <div className="space-y-6">
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-6 gap-2 sm:gap-2.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs flex flex-col justify-between hover:border-border/80 transition-all"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-text-muted truncate">{kpi.label}</span>
                <div className={`p-1 sm:p-1.5 rounded-lg ${kpi.bg} ${kpi.border} border shrink-0`}>
                  <Icon className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${kpi.color}`} />
                </div>
              </div>
              <div>
                <span className="text-lg sm:text-xl font-bold text-text tracking-tight">{kpi.value}</span>
                {kpi.sub && (
                  <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 leading-snug truncate">{kpi.sub}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Distribution Activity Table */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-border/80">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-text">Hourly Rush & Delivery Pacing</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                    24h Pacing
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-0.5">Track hourly order rushes and completion progress throughout the day</p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs font-mono font-medium px-2.5 py-1 rounded-lg bg-page border border-border text-text">
                  Avg {overview.avgDurationMinutes}m / trip
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-page/70 text-text-muted uppercase text-[10px] font-semibold tracking-wider">
                    <th className="py-2.5 px-3">Hour Slot</th>
                    <th className="py-2.5 px-3 text-center">Orders Placed</th>
                    <th className="py-2.5 px-3 text-center">Active</th>
                    <th className="py-2.5 px-3 text-center">Completed</th>
                    <th className="py-2.5 px-3 text-right">Fulfillment Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {hourlyActivity.map((slot) => {
                    const ordersPlaced = slot.ordersPlaced ?? (slot as any).ordersCount ?? 0
                    const inTransit = slot.inTransit ?? (slot as any).inTransitCount ?? 0
                    const completed = slot.completed ?? (slot as any).completedCount ?? 0
                    const total = ordersPlaced + completed + inTransit
                    const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0
                    const inTransitPct = total > 0 ? Math.round((inTransit / total) * 100) : 0
                    const peakOrders = peakSlot ? (peakSlot.ordersPlaced ?? (peakSlot as any).ordersCount ?? 0) : 0
                    const isPeak = Boolean(peakOrders > 0 && slot.hour === peakSlot?.hour)

                    return (
                      <tr key={slot.hour} className="hover:bg-page/40 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-text text-xs">{slot.hour}</span>
                            {isPeak && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                Peak
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-primary/10 text-primary">
                            {ordersPlaced}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-blue-500/10 text-blue-600">
                            {inTransit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-emerald-500/10 text-emerald-600">
                            {completed}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <div className="w-24 h-2 bg-page rounded-full overflow-hidden flex border border-border/50">
                              <div
                                style={{ width: `${completedPct}%` }}
                                className="bg-emerald-500 h-full"
                                title={`Completed: ${completedPct}%`}
                              />
                              <div
                                style={{ width: `${inTransitPct}%` }}
                                className="bg-blue-500 h-full"
                                title={`Active: ${inTransitPct}%`}
                              />
                            </div>
                            <span className="text-[11px] font-mono font-semibold text-text-muted min-w-8 text-right">
                              {total}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-border mt-4 flex items-center justify-between text-xs text-text-muted">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <span>Higher completion progress indicates rapid order delivery.</span>
            </span>
            <div className="flex items-center gap-3 text-[11px]">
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
