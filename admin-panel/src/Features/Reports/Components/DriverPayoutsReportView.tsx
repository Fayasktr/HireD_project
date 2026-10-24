import { IndianRupee, CheckCircle2, Clock } from 'lucide-react'
import type { DriverPayoutReportResponse, PayoutStatusFilter } from '../Types'

interface DriverPayoutsReportViewProps {
  data?: DriverPayoutReportResponse
  isLoading?: boolean
  selectedStatus: PayoutStatusFilter
  onSelectStatus: (status: PayoutStatusFilter) => void
}

export function DriverPayoutsReportView({
  data,
  isLoading,
  selectedStatus,
  onSelectStatus,
}: DriverPayoutsReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        Calculating driver wallet earnings and settling reimbursable expenses...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        No driver payout settlement records found.
      </div>
    )
  }

  const { summary, items } = data

  const statuses: { id: PayoutStatusFilter; label: string }[] = [
    { id: 'ALL', label: 'All Drivers' },
    { id: 'PENDING', label: 'Pending Settlement' },
    { id: 'CREDITED', label: 'Settled & Credited' },
  ]

  return (
    <div className="space-y-6">
      {/* Payout Settlement KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Active Drivers</span>
          <span className="text-2xl font-bold text-text tracking-tight">
            {summary.totalDriversActive}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">{summary.totalTripsCompleted} trips executed</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Gross Trip Earnings</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-text-muted mr-0.5" />
            {summary.grossPlatformTripEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Base driver revenue share</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Approved Expenses</span>
          <span className="text-2xl font-bold text-blue-600 tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-blue-400 mr-0.5" />
            {summary.totalApprovedExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Tolls, parking, permits</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Total Net Payable</span>
          <span className="text-2xl font-bold text-primary tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-primary/70 mr-0.5" />
            {summary.totalNetPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Gross + Expenses</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Paid to Wallet</span>
          <span className="text-2xl font-bold text-emerald-600 tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-emerald-400 mr-0.5" />
            {summary.totalPaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Disbursed balance</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Pending Settlement</span>
          <span className="text-2xl font-bold text-amber-600 tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-amber-400 mr-0.5" />
            {summary.totalPendingSettlement.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Outstanding payout</p>
        </div>
      </div>

      {/* Driver Settlement Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Table Filter Tabs */}
        <div className="p-4 border-b border-border flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text">Settlement Status:</span>
            <div className="flex items-center gap-1">
              {statuses.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStatus(s.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedStatus === s.id
                      ? 'bg-primary text-white'
                      : 'bg-page hover:bg-border text-text-muted hover:text-text'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/50 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Driver Code & Name</th>
                <th className="py-3 px-4 text-center">Completed Trips</th>
                <th className="py-3 px-4 text-right">Trip Earnings</th>
                <th className="py-3 px-4 text-right">Expenses Reimbursed</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4 text-right">Disbursed Paid</th>
                <th className="py-3 px-4 text-right">Pending Balance</th>
                <th className="py-3 px-4 text-center">Settlement Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-text-muted">
                    No driver settlements matching the status filter.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.driverId}
                    data-testid={`driver-payout-row-${item.driverId}`}
                    className="hover:bg-page/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <span className="font-bold text-text block">{item.driverName}</span>
                      <span className="font-mono text-[10px] text-text-muted block">{item.driverCode}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-text">{item.tripsCompleted}</td>
                    <td className="py-3 px-4 text-right font-mono text-text">
                      ₹{item.grossTripEarnings.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-blue-600">
                      ₹{item.expensesReimbursed.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-text">
                      ₹{item.netPayable.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-600">
                      ₹{item.paidAmount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-amber-600">
                      ₹{item.pendingBalance.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.payoutStatus === 'CREDITED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {item.payoutStatus === 'CREDITED' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {item.payoutStatus}
                      </span>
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
