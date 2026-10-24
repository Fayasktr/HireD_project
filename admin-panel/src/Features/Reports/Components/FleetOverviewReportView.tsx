import { Truck, CheckCircle2, AlertOctagon, Clock, Users, Gauge } from 'lucide-react'
import type { TripsSummaryReportResponse } from '../Types'

interface FleetOverviewReportViewProps {
  data?: TripsSummaryReportResponse
  isLoading?: boolean
}

export function FleetOverviewReportView({ data, isLoading }: FleetOverviewReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        Loading fleet operational telemetry...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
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
    },
    {
      label: 'In-Transit Freight',
      value: overview.inTransitCount,
      icon: Clock,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      label: 'Dispatched & Assigned',
      value: overview.assignedCount,
      icon: Users,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
    },
    {
      label: 'Completed Today',
      value: overview.completedToday,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Cancelled / Missed',
      value: overview.cancelledToday + overview.missedToday,
      icon: AlertOctagon,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
    },
    {
      label: 'Fleet Utilization Rate',
      value: `${overview.fleetUtilizationRate}%`,
      sub: `${overview.activeDriversOnline} of ${overview.totalFleetSize} drivers active`,
      icon: Gauge,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className="p-4 rounded-2xl bg-surface border border-border flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-text-muted">{kpi.label}</span>
                <div className={`p-1.5 rounded-lg ${kpi.bg}`}>
                  <Icon className={`w-3.5 h-3.5 ${kpi.color}`} />
                </div>
              </div>
              <div>
                <span className="text-xl font-bold text-text tracking-tight">{kpi.value}</span>
                {kpi.sub && (
                  <p className="text-[10px] text-text-muted mt-0.5 leading-tight">{kpi.sub}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Distribution Activity */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-text">Hourly Dispatch & Completion Throughput</h3>
              <p className="text-xs text-text-muted">Fleet operational pacing across 24-hour delivery window</p>
            </div>
            <span className="text-xs font-mono text-text-muted">Avg {overview.avgDurationMinutes}m / trip</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-page/50 text-text-muted uppercase text-[10px]">
                  <th className="py-2.5 px-3">Hour Slot</th>
                  <th className="py-2.5 px-3">Orders Placed</th>
                  <th className="py-2.5 px-3">In Transit</th>
                  <th className="py-2.5 px-3">Completed</th>
                  <th className="py-2.5 px-3 text-right">Throughput Ratio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hourlyActivity.map((slot) => {
                  const total = slot.ordersPlaced + slot.completed + slot.inTransit
                  return (
                    <tr key={slot.hour} className="hover:bg-page/40 transition-colors">
                      <td className="py-2 px-3 font-mono font-medium text-text">{slot.hour}</td>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-primary">{slot.ordersPlaced}</span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-blue-600">{slot.inTransit}</span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-emerald-600">{slot.completed}</span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <div className="w-16 h-2 bg-page rounded-full overflow-hidden flex">
                            <div
                              style={{ width: `${Math.min(100, (slot.completed / (total || 1)) * 100)}%` }}
                              className="bg-emerald-500 h-full"
                            />
                            <div
                              style={{ width: `${Math.min(100, (slot.inTransit / (total || 1)) * 100)}%` }}
                              className="bg-blue-500 h-full"
                            />
                          </div>
                          <span className="text-[10px] font-mono text-text-muted">{total}</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Status Distribution */}
        <div className="p-5 rounded-2xl bg-surface border border-border flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-text mb-1">Trip Status Breakdown</h3>
            <p className="text-xs text-text-muted mb-4">Volume distribution across operational lifecycle</p>

            <div className="space-y-4">
              {statusDistribution.map((item) => (
                <div key={item.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text">{item.status}</span>
                    <span className="font-mono text-text-muted">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-page rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.status === 'CLOSED'
                          ? 'bg-emerald-500'
                          : item.status === 'ONGOING'
                          ? 'bg-blue-500'
                          : item.status === 'ASSIGNED'
                          ? 'bg-purple-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border mt-6">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Date Scope:</span>
              <span className="font-mono font-medium text-text">{data.date}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
