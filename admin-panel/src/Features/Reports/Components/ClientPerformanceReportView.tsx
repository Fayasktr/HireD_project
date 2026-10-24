import { Building2, IndianRupee } from 'lucide-react'
import type { ClientPerformanceReportResponse } from '../Types'

interface ClientPerformanceReportViewProps {
  data?: ClientPerformanceReportResponse
  isLoading?: boolean
  minOrders: number | undefined
  onMinOrdersChange: (min: number | undefined) => void
}

export function ClientPerformanceReportView({
  data,
  isLoading,
  minOrders,
  onMinOrdersChange,
}: ClientPerformanceReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        Aggregating corporate partner order volumes and account analytics...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        No client performance data found.
      </div>
    )
  }

  const { summary, items } = data

  return (
    <div className="space-y-6">
      {/* Platform Level Client KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Corporate Partners</span>
          <span className="text-2xl font-bold text-text tracking-tight">
            {summary.totalClientsCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Active enterprise accounts</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Total Platform Revenue</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-text-muted mr-0.5" />
            {summary.totalPlatformRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Gross client bookings</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Orders Placed</span>
          <span className="text-2xl font-bold text-primary tracking-tight">
            {summary.totalOrdersPlaced}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Total demand volume</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Completion Rate</span>
          <span className="text-2xl font-bold text-emerald-600 tracking-tight">
            {summary.overallPlatformCompletionRate}%
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">On-time fulfillment ratio</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Avg Order Value (AOV)</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-text-muted mr-0.5" />
            {summary.averageOrderValue.toFixed(2)}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Per-trip client spend</p>
        </div>
      </div>

      {/* Corporate Clients Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-text">Corporate Accounts Volume & Spend Ledger</span>
          <div className="flex items-center gap-2">
            <span className="text-text-muted">Min Orders Volume:</span>
            <input
              type="number"
              placeholder="e.g. 5"
              value={minOrders || ''}
              onChange={(e) => onMinOrdersChange(e.target.value ? Number(e.target.value) : undefined)}
              className="w-24 py-1 px-2 bg-page border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/50 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Corporate Client</th>
                <th className="py-3 px-4 text-center">Total Orders</th>
                <th className="py-3 px-4 text-center">Completed</th>
                <th className="py-3 px-4 text-center">Cancelled</th>
                <th className="py-3 px-4 text-right">Completion Rate</th>
                <th className="py-3 px-4 text-right">Total Client Spend</th>
                <th className="py-3 px-4 text-right">Average Order Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-text-muted">
                    No clients meet the order volume criteria.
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
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-page border border-border">
                          <Building2 className="w-3.5 h-3.5 text-text-muted" />
                        </div>
                        <span className="font-semibold text-text">{item.companyName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-text">{item.totalOrders}</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">
                      {item.completedOrders}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-rose-600">
                      {item.cancelledOrders}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600">
                      {item.completionRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-text">
                      ₹{item.totalSpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-muted">
                      ₹{item.averageOrderValue.toFixed(2)}
                    </td>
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
