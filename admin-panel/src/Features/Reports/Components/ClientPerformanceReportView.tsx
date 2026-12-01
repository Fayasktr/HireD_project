import { Link } from 'react-router-dom'
import { Building2, IndianRupee, Users } from 'lucide-react'
import { COMPANIES } from '@/Lib/Constants'
import type { ClientPerformanceReportResponse } from '../Types'

interface ClientPerformanceReportViewProps {
  data?: ClientPerformanceReportResponse
  isLoading?: boolean
  minOrders: number | undefined
  onMinOrdersChange: (min: number | undefined) => void
  canViewPrices?: boolean
}

export function ClientPerformanceReportView({
  data,
  isLoading,
  minOrders,
  onMinOrdersChange,
  canViewPrices = true,
}: ClientPerformanceReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Aggregating corporate partner order volumes and account analytics...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No client performance data found.
      </div>
    )
  }

  const { summary, items } = data
  const totalOrders = summary.totalOrdersAllClients ?? summary.totalOrdersPlaced ?? 0
  const completedOrders = summary.totalCompletedAllClients ?? 0
  const avgOrderValue =
    summary.averageOrderValue ??
    (completedOrders > 0 ? (summary.totalPlatformRevenue ?? 0) / completedOrders : 0)

  return (
    <div className="space-y-6">
      {/* Platform Level Client KPI Cards */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 ${canViewPrices ? 'lg:grid-cols-5' : 'lg:grid-cols-3'} gap-3`}>
        <div className="p-3.5 rounded-2xl bg-surface border border-border shadow-2xs">
          <span className="text-xs font-semibold text-text-muted block mb-1 truncate">Corporate Partners</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight tabular-nums">
            {summary.totalClientsCount ?? 0}
          </span>
          <p className="text-[11px] text-text-muted mt-0.5 truncate">Active enterprise accounts</p>
        </div>

        {canViewPrices && (
          <div className="p-3.5 rounded-2xl bg-surface border border-border shadow-2xs">
            <span className="text-xs font-semibold text-text-muted block mb-1 truncate">Total Platform Revenue</span>
            <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center tabular-nums">
              <IndianRupee className="w-3.5 h-3.5 text-text-muted mr-0.5 shrink-0" />
              <span className="truncate">
                {(summary.totalPlatformRevenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </span>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">Gross client bookings</p>
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-surface border border-border shadow-2xs">
          <span className="text-xs font-semibold text-text-muted block mb-1 truncate">Orders Placed</span>
          <span className="text-lg sm:text-xl font-bold text-primary tracking-tight tabular-nums">
            {totalOrders}
          </span>
          <p className="text-[11px] text-text-muted mt-0.5 truncate">Total demand volume</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-surface border border-border shadow-2xs">
          <span className="text-xs font-semibold text-text-muted block mb-1 truncate">Completion Rate</span>
          <span className="text-lg sm:text-xl font-bold text-emerald-600 tracking-tight tabular-nums">
            {summary.overallPlatformCompletionRate ?? 0}%
          </span>
          <p className="text-[11px] text-text-muted mt-0.5 truncate">On-time fulfillment ratio</p>
        </div>

        {canViewPrices && (
          <div className="p-3.5 rounded-2xl bg-surface border border-border shadow-2xs">
            <span className="text-xs font-semibold text-text-muted block mb-1 truncate">Avg Order Value (AOV)</span>
            <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center tabular-nums">
              <IndianRupee className="w-3.5 h-3.5 text-text-muted mr-0.5 shrink-0" />
              <span className="truncate">{avgOrderValue.toFixed(2)}</span>
            </span>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">Per-trip client spend</p>
          </div>
        )}
      </div>

      {/* Corporate Clients Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs bg-surface">
          <div>
            <span className="font-bold text-text text-sm">Corporate Accounts Volume & Spend Ledger</span>
            <p className="text-xs text-text-muted mt-0.5">Enterprise partners ranked by booking frequency and revenue throughput</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-text-muted font-medium">Min Orders Volume:</span>
            <div className="flex items-center bg-page border border-border px-2.5 py-1 rounded-xl shadow-2xs">
              <input
                type="number"
                placeholder="e.g. 5"
                value={minOrders || ''}
                onChange={(e) => onMinOrdersChange(e.target.value ? Number(e.target.value) : undefined)}
                className="w-20 bg-transparent text-xs text-text font-semibold focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/70 text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Corporate Client</th>
                <th className="py-3 px-4 text-center">Total Orders</th>
                <th className="py-3 px-4 text-center">Completed</th>
                <th className="py-3 px-4 text-center">Cancelled</th>
                <th className="py-3 px-4 text-right">Completion Rate</th>
                {canViewPrices && <th className="py-3 px-4 text-right">Total Client Spend</th>}
                {canViewPrices && <th className="py-3 px-4 text-right">Average Order Value</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={canViewPrices ? 7 : 5} className="text-center py-16 text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <Users className="w-8 h-8 text-text-muted/40 mb-2" />
                      <p className="font-semibold text-text">No corporate partners found</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        No clients meet the order volume criteria for this reporting window.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.companyId}
                    data-testid={`client-performance-row-${item.companyId}`}
                    className="hover:bg-page/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-page border border-border text-primary shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <Link
                            to={`${COMPANIES}/${item.companyId}`}
                            className="font-bold text-text hover:text-primary transition-colors text-xs block"
                          >
                            {item.companyName}
                          </Link>
                          <span className="text-[10px] text-text-muted font-mono">{item.companyId}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-text text-xs">{item.totalOrders}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-emerald-500/10 text-emerald-600">
                        {item.completedOrders}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-rose-500/10 text-rose-600">
                        {item.cancelledOrders}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 bg-page rounded-full overflow-hidden border border-border/50">
                          <div
                            style={{ width: `${Math.min(100, item.completionRate)}%` }}
                            className="bg-emerald-500 h-full rounded-full"
                          />
                        </div>
                        <span className="font-mono font-bold text-emerald-600 text-xs">
                          {item.completionRate}%
                        </span>
                      </div>
                    </td>
                    {canViewPrices && (
                      <td className="py-3 px-4 text-right font-mono font-bold text-text text-xs">
                        ₹{item.totalSpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    )}
                    {canViewPrices && (
                      <td className="py-3 px-4 text-right font-mono text-text-muted text-xs">
                        ₹{item.averageOrderValue.toFixed(2)}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
