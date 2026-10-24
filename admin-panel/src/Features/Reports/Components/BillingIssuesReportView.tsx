import { AlertTriangle, IndianRupee, Filter } from 'lucide-react'
import type { BillingIssuesReportResponse, BillingIssueType } from '../Types'

interface BillingIssuesReportViewProps {
  data?: BillingIssuesReportResponse
  isLoading?: boolean
  selectedType: BillingIssueType
  onSelectType: (type: BillingIssueType) => void
  minVariance: number | undefined
  onMinVarianceChange: (val: number | undefined) => void
}

export function BillingIssuesReportView({
  data,
  isLoading,
  selectedType,
  onSelectType,
  minVariance,
  onMinVarianceChange,
}: BillingIssuesReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        Auditing trip financials and checking for billing discrepancies...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        No billing discrepancy data found for current filters.
      </div>
    )
  }

  const { summary, items } = data

  const issueTypes: { id: BillingIssueType; label: string }[] = [
    { id: 'ALL', label: 'All Issues' },
    { id: 'FARE_OVERRIDE', label: 'Fare Overrides' },
    { id: 'EXPENSE_OVER_THRESHOLD', label: 'Expenses > Threshold' },
    { id: 'SPLIT_MISMATCH', label: 'Split Mismatches' },
    { id: 'ADMIN_CLOSED_PAYOUT', label: 'Admin Closed Payouts' },
  ]

  const getIssueBadge = (type: string) => {
    switch (type) {
      case 'FARE_OVERRIDE':
        return 'bg-amber-50 text-amber-700 border-amber-200'
      case 'EXPENSE_OVER_THRESHOLD':
        return 'bg-rose-50 text-rose-700 border-rose-200'
      case 'SPLIT_MISMATCH':
        return 'bg-purple-50 text-purple-700 border-purple-200'
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200'
    }
  }

  return (
    <div className="space-y-6">
      {/* Financial Discrepancy KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Total Discrepancies</span>
          <span className="text-2xl font-bold text-rose-600 tracking-tight">
            {summary.totalDiscrepancies}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Flagged for financial review</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Total Variance Amount</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-4 h-4 text-text-muted mr-0.5" />
            {summary.totalVarianceAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Gross financial variance</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Fare Overrides</span>
          <span className="text-2xl font-bold text-amber-600 tracking-tight">
            {summary.fareOverridesCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Actual vs estimated rate</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Excess Expenses (&gt; ₹1,000)</span>
          <span className="text-2xl font-bold text-rose-500 tracking-tight">
            {summary.expensesOverThresholdCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Single toll/parking breach</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Split Mismatches</span>
          <span className="text-2xl font-bold text-purple-600 tracking-tight">
            {summary.splitMismatchesCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Contract vs recorded ratio</p>
        </div>
      </div>

      {/* Discrepancies Ledger Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Table Filter Bar */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-text-muted" />
            <span className="text-xs font-semibold text-text">Filter Issue Category:</span>
            <div className="flex items-center gap-1">
              {issueTypes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectType(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedType === t.id
                      ? 'bg-primary text-white'
                      : 'bg-page hover:bg-border text-text-muted hover:text-text'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-text-muted">Min Variance:</span>
            <input
              type="number"
              placeholder="e.g. 500"
              value={minVariance || ''}
              onChange={(e) => onMinVarianceChange(e.target.value ? Number(e.target.value) : undefined)}
              className="w-24 py-1 px-2 bg-page border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/50 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Trip & Order #</th>
                <th className="py-3 px-4">Client & Driver</th>
                <th className="py-3 px-4">Issue Classification</th>
                <th className="py-3 px-4 text-right">Recorded Fare</th>
                <th className="py-3 px-4 text-right">Expected Fare</th>
                <th className="py-3 px-4 text-right">Discrepancy Variance</th>
                <th className="py-3 px-4">Audit Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-text-muted">
                    No billing discrepancies found for the selected filter criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.tripId}
                    data-testid={`billing-issue-row-${item.tripId}`}
                    className="hover:bg-page/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-primary block">{item.tripCode}</span>
                      <span className="font-mono text-[10px] text-text-muted block">{item.orderCode}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-text block">{item.companyName}</span>
                      <span className="text-[11px] text-text-muted block">{item.driverName}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getIssueBadge(
                          item.issueType
                        )}`}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        {item.issueType.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium">
                      ₹{item.recordedAmount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-muted">
                      ₹{item.expectedAmount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                      +₹{item.varianceAmount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="text-[11px] text-text leading-tight truncate" title={item.description}>
                        {item.description}
                      </p>
                      <span className="text-[10px] text-text-muted block mt-0.5">
                        {new Date(item.occurredAt).toLocaleDateString()}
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
