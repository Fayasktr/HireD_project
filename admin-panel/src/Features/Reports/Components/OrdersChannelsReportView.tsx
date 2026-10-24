import { Globe, PhoneCall, TrendingUp, CheckCircle2, XCircle } from 'lucide-react'
import type { OrdersSummaryReportResponse } from '../Types'

interface OrdersChannelsReportViewProps {
  data?: OrdersSummaryReportResponse
  isLoading?: boolean
}

export function OrdersChannelsReportView({ data, isLoading }: OrdersChannelsReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        Loading intake channel analytics...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        No channel analytics available.
      </div>
    )
  }

  const { totalOrders, channels, statusBreakdown } = data

  return (
    <div className="space-y-6">
      {/* Channel Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {channels.map((ch) => {
          const isPortal = ch.channel === 'B2B_PORTAL'
          return (
            <div
              key={ch.channel}
              className="p-5 rounded-2xl bg-surface border border-border flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2 rounded-xl ${
                        isPortal ? 'bg-primary/10 text-primary' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {isPortal ? <Globe className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-text">
                        {isPortal ? 'B2B Self-Service Portal' : 'Manual Dispatch (Phone / WhatsApp)'}
                      </h3>
                      <p className="text-[11px] text-text-muted">
                        {isPortal ? 'Direct client online order placement' : 'Admin manual order intake wizard'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-page border border-border text-text">
                    {ch.percentageOfTotal}% of total
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 my-4 py-3 px-3.5 bg-page rounded-xl border border-border">
                  <div>
                    <span className="text-[11px] text-text-muted block">Volume</span>
                    <span className="text-lg font-bold text-text">{ch.totalOrders}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-muted block">Completed</span>
                    <span className="text-lg font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {ch.completed}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-muted block">Cancelled</span>
                    <span className="text-lg font-bold text-rose-600 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" />
                      {ch.cancelled}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-border">
                <span className="text-text-muted flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-primary" />
                  Order Conversion Rate
                </span>
                <span className="font-bold font-mono text-primary">{ch.conversionRate}%</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Orders Lifecycle Status Breakdown */}
      <div className="p-5 rounded-2xl bg-surface border border-border">
        <h3 className="text-sm font-semibold text-text mb-1">Commercial Orders Status Distribution</h3>
        <p className="text-xs text-text-muted mb-4">
          Total orders evaluated across all intake channels: <strong className="text-text">{totalOrders}</strong>
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statusBreakdown.map((sb) => (
            <div key={sb.status} className="p-3.5 rounded-xl bg-page border border-border">
              <span className="text-[11px] font-semibold text-text-muted block mb-1">
                {sb.status}
              </span>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-text">{sb.count}</span>
                <span className="text-xs font-mono text-text-muted">{sb.percentage}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
