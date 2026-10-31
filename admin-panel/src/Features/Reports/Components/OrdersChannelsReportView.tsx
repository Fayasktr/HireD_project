import { Globe, PhoneCall, TrendingUp, CheckCircle2, XCircle } from 'lucide-react'
import type { OrdersSummaryReportResponse } from '../Types'
import { humanizeStatus } from '../Utils/Formatters'

interface OrdersChannelsReportViewProps {
  data?: OrdersSummaryReportResponse
  isLoading?: boolean
}

export function OrdersChannelsReportView({ data, isLoading }: OrdersChannelsReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">Loading intake channel analytics...</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No channel analytics available.
      </div>
    )
  }

  const { totalOrders, channels, statusBreakdown } = data

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACCEPTED':
      case 'APPROVED':
        return { dot: 'bg-emerald-500', badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20' }
      case 'RECEIVED':
        return { dot: 'bg-blue-500', badge: 'bg-blue-500/10 text-blue-700 border-blue-500/20' }
      case 'REJECTED':
        return { dot: 'bg-rose-500', badge: 'bg-rose-500/10 text-rose-700 border-rose-500/20' }
      case 'CANCELLED':
        return { dot: 'bg-amber-500', badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20' }
      default:
        return { dot: 'bg-slate-400', badge: 'bg-slate-100 text-slate-700 border-slate-200' }
    }
  }

  return (
    <div className="space-y-6">
      {/* Channel Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {channels.map((ch) => {
          const isPortal = ch.channel === 'B2B_PORTAL'
          return (
            <div
              key={ch.channel}
              className="p-6 rounded-2xl bg-surface border border-border shadow-2xs flex flex-col justify-between hover:border-border/80 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-3 rounded-2xl ${
                        isPortal
                          ? 'bg-primary/10 text-primary border border-primary/20'
                          : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                      }`}
                    >
                      {isPortal ? <Globe className="w-5 h-5" /> : <PhoneCall className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-text">
                        {isPortal ? 'B2B Self-Service Portal' : 'Manual Dispatch (Phone / WhatsApp)'}
                      </h3>
                      <p className="text-xs text-text-muted mt-0.5">
                        {isPortal ? 'Direct client online order placement' : 'Admin manual order intake wizard'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-page border border-border text-text shadow-2xs">
                    {ch.percentageOfTotal}% of total
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 my-4 p-4 bg-page rounded-xl border border-border/80">
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted block mb-0.5">Volume</span>
                    <span className="text-xl font-bold text-text">{ch.totalOrders}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted block mb-0.5">Completed</span>
                    <span className="text-xl font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      {ch.completed}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted block mb-0.5">Cancelled</span>
                    <span className="text-xl font-bold text-rose-600 flex items-center gap-1">
                      <XCircle className="w-4 h-4" />
                      {ch.cancelled}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                <span className="text-text-muted flex items-center gap-1.5 font-medium">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  Order Conversion Rate
                </span>
                <div className="flex items-center gap-2">
                  <div className="w-20 h-2 bg-page rounded-full overflow-hidden border border-border/50">
                    <div
                      style={{ width: `${ch.conversionRate}%` }}
                      className="bg-primary h-full rounded-full"
                    />
                  </div>
                  <span className="font-bold font-mono text-primary">{ch.conversionRate}%</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Orders Lifecycle Status Breakdown */}
      <div className="p-6 rounded-2xl bg-surface border border-border shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-border/80">
          <div>
            <h3 className="text-base font-bold text-text">Commercial Orders Status Distribution</h3>
            <p className="text-xs text-text-muted mt-0.5">
              Breakdown of current intake volume across operational lifecycle stages
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-xl bg-page border border-border text-text self-start sm:self-auto">
            Total Intake: <strong className="text-primary font-bold">{totalOrders} Orders</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-2 sm:gap-2.5">
          {statusBreakdown.map((sb) => {
            const colors = getStatusColor(sb.status)
            const humanLabel = humanizeStatus(sb.status)

            return (
              <div
                key={sb.status}
                className="p-2.5 sm:p-3 rounded-xl bg-page border border-border/80 hover:border-border transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                      <span className="text-[10px] sm:text-xs font-bold text-text truncate">{sb.status}</span>
                    </div>
                    <span className="text-[10px] sm:text-xs font-mono font-bold text-text-muted shrink-0">{sb.percentage}%</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-text-muted leading-tight mb-2 truncate">{humanLabel}</p>
                </div>
                <div>
                  <span className="text-lg sm:text-xl font-bold text-text">{sb.count}</span>
                  <div className="w-full bg-surface rounded-full h-1.5 mt-1.5 overflow-hidden border border-border/40">
                    <div
                      className={`h-full rounded-full ${colors.dot}`}
                      style={{ width: `${sb.percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
