import { AlertTriangle, IndianRupee, Filter, Building2, User, FileText } from 'lucide-react'
import type { BillingIssuesReportResponse, BillingIssueType } from '../Types'
import { formatCurrency, formatReportDate, humanizeStatus } from '../Utils/Formatters'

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
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Auditing trip financials and checking for billing discrepancies...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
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
        return 'bg-amber-500/10 text-amber-700 border-amber-500/20'
      case 'EXPENSE_OVER_THRESHOLD':
        return 'bg-rose-500/10 text-rose-700 border-rose-500/20'
      case 'SPLIT_MISMATCH':
        return 'bg-purple-500/10 text-purple-700 border-purple-500/20'
      default:
        return 'bg-slate-500/10 text-slate-700 border-slate-500/20'
    }
  }

  return (
    <div className="space-y-6">
      {/* Financial Discrepancy KPI Summary Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Total Discrepancies</span>
          <span className="text-lg sm:text-xl font-bold text-rose-600 tracking-tight">
            {summary.totalDiscrepancies}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Flagged for financial review</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Total Variance Amount</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-text-muted mr-0.5 shrink-0" />
            <span className="truncate">{summary.totalVarianceAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Gross financial variance</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Fare Overrides</span>
          <span className="text-lg sm:text-xl font-bold text-amber-600 tracking-tight">
            {summary.fareOverridesCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Actual vs estimated rate</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Excess Expenses (&gt; ₹1,000)</span>
          <span className="text-lg sm:text-xl font-bold text-rose-500 tracking-tight">
            {summary.expensesOverThresholdCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Single toll/parking breach</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Split Mismatches</span>
          <span className="text-lg sm:text-xl font-bold text-purple-600 tracking-tight">
            {summary.splitMismatchesCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Contract vs recorded ratio</p>
        </div>
      </div>

      {/* Discrepancies Ledger Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Table Filter Bar */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-surface">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text">
              <Filter className="w-3.5 h-3.5 text-primary" />
              <span>Filter Issue Category:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {issueTypes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectType(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    selectedType === t.id
                      ? 'bg-primary text-white shadow-2xs'
                      : 'bg-page hover:bg-border/60 text-text-muted hover:text-text border border-border/60'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-text-muted font-medium">Min Variance:</span>
            <div className="flex items-center bg-page border border-border px-2.5 py-1 rounded-xl shadow-2xs">
              <span className="text-text-muted font-bold mr-1">₹</span>
              <input
                type="number"
                placeholder="e.g. 500"
                value={minVariance || ''}
                onChange={(e) => onMinVarianceChange(e.target.value ? Number(e.target.value) : undefined)}
                className="w-20 bg-transparent text-xs text-text font-semibold focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/70 text-[11px] font-bold text-text-muted uppercase tracking-wider">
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
                  <td colSpan={7} className="text-center py-16 text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <FileText className="w-8 h-8 text-text-muted/40 mb-2" />
                      <p className="font-semibold text-text">No billing discrepancies found</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        No financial audits match the selected issue category or threshold.
                      </p>
                    </div>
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
                      <span className="font-mono font-bold text-primary block text-xs">{item.tripCode}</span>
                      <span className="font-mono text-[10px] text-text-muted block mt-0.5">{item.orderCode}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-text-muted shrink-0" />
                        <span className="font-semibold text-text text-xs">{item.companyName}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-text-muted text-[11px] mt-0.5">
                        <User className="w-3 h-3 text-text-muted/70 shrink-0" />
                        <span>{item.driverName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${getIssueBadge(
                          item.issueType
                        )}`}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{humanizeStatus(item.issueType)}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-text">
                      {formatCurrency(item.recordedAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-muted">
                      {formatCurrency(item.expectedAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 border border-rose-500/20">
                        +{formatCurrency(item.varianceAmount)}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-sm">
                      <p className="text-[11px] text-text leading-snug" title={item.description}>
                        {item.description}
                      </p>
                      <span className="text-[10px] text-text-muted block mt-1">
                        Audited on: {formatReportDate(item.occurredAt)}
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
