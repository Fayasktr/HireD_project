import { Fragment, useState } from 'react'
import { IndianRupee, CheckCircle2, Clock, Wallet, User, ChevronDown, ChevronRight } from 'lucide-react'
import { useDriverPayoutTripsReport } from '../Hooks/UseReportQueries'
import type { DriverPayoutReportResponse, DriverTypeFilter, PayoutStatusFilter } from '../Types'

interface DriverPayoutsReportViewProps {
  data?: DriverPayoutReportResponse
  isLoading?: boolean
  selectedStatus: PayoutStatusFilter
  onSelectStatus: (status: PayoutStatusFilter) => void
  selectedDriverType: DriverTypeFilter
  onSelectDriverType: (driverType: DriverTypeFilter) => void
  startDate?: string
  endDate?: string
  regionId?: string
}

const DRIVER_TYPE_LABEL: Record<'SALARIED' | 'COMMISSION' | 'OUTSOURCED', string> = {
  SALARIED: 'Salaried',
  COMMISSION: 'Commission',
  OUTSOURCED: 'Outsourced',
}

function DriverTripsExpandRow({
  driverId,
  startDate,
  endDate,
  regionId,
}: {
  driverId: string
  startDate?: string
  endDate?: string
  regionId?: string
}) {
  const { data: trips, isLoading } = useDriverPayoutTripsReport(driverId, {
    startDate,
    endDate,
    regionId,
  })

  return (
    <tr className="bg-page/60">
      <td colSpan={10} className="px-6 py-3">
        {isLoading ? (
          <div className="text-xs text-text-muted py-2">Loading trip-level payroll breakdown...</div>
        ) : !trips || trips.length === 0 ? (
          <div className="text-xs text-text-muted py-2">No completed trips found in this period.</div>
        ) : (
          <div className="rounded-xl border border-border bg-surface overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-border bg-page/70 text-[10px] font-bold text-text-muted uppercase">
                  <th className="py-2 px-3">Trip Code</th>
                  <th className="py-2 px-3">Chart / Time Band</th>
                  <th className="py-2 px-3 text-right">Share %</th>
                  <th className="py-2 px-3 text-right">Odometer (km)</th>
                  <th className="py-2 px-3 text-right">GPS (km)</th>
                  <th className="py-2 px-3 text-right">Variance</th>
                  <th className="py-2 px-3 text-right">Trip Payout</th>
                  <th className="py-2 px-3 text-right">Expenses</th>
                  <th className="py-2 px-3 text-center">Status / Hold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {trips.map((t) => (
                  <tr key={t.tripId}>
                    <td className="py-2 px-3 font-mono font-semibold text-text">{t.tripCode}</td>
                    <td className="py-2 px-3 text-text-muted">
                      {t.chartVersion || 'Standard'} {t.timeBand ? `• ${t.timeBand}` : ''}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {t.appliedSharePercent != null ? `${t.appliedSharePercent}%` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {t.odometerDistanceKm != null ? `${t.odometerDistanceKm.toFixed(1)}` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {t.gpsDistanceKm != null ? `${t.gpsDistanceKm.toFixed(1)}` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {t.discrepancyPercent != null ? (
                        <span className={t.isDiscrepancyHeld || t.discrepancyPercent > 10 ? 'text-rose-600 font-bold' : 'text-text-muted'}>
                          {t.discrepancyPercent.toFixed(1)}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-text">
                      ₹{t.walletCreditAmount.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-blue-600">
                      ₹{t.expensesAmount.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.isDiscrepancyHeld || t.payoutHoldStatus === 'HELD'
                            ? 'bg-rose-500/10 text-rose-700'
                            : t.payoutStatus === 'CREDITED'
                              ? 'bg-emerald-500/10 text-emerald-700'
                              : 'bg-amber-500/10 text-amber-700'
                        }`}
                      >
                        {t.isDiscrepancyHeld || t.payoutHoldStatus === 'HELD' ? 'HELD' : (t.payoutStatus ?? 'PENDING')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </td>
    </tr>
  )
}

export function DriverPayoutsReportView({
  data,
  isLoading,
  selectedStatus,
  onSelectStatus,
  selectedDriverType,
  onSelectDriverType,
  startDate,
  endDate,
  regionId,
}: DriverPayoutsReportViewProps) {
  const [expandedDriverId, setExpandedDriverId] = useState<string | null>(null)
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Calculating driver wallet earnings and settling reimbursable expenses...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No driver payout settlement records found.
      </div>
    )
  }

  const { summary, items } = data
  const grossTripEarnings = summary.totalGrossEarnings ?? summary.grossPlatformTripEarnings ?? 0
  const approvedExpenses = summary.totalExpensesApproved ?? summary.totalApprovedExpenses ?? 0
  const netPayable = summary.totalNetPayable ?? 0
  const paidAmount = summary.totalPaidOut ?? summary.totalPaidAmount ?? 0
  const pendingSettlement = summary.totalPendingSettlement ?? 0

  const statuses: { id: PayoutStatusFilter; label: string }[] = [
    { id: 'ALL', label: 'All Drivers' },
    { id: 'PENDING', label: 'Pending Settlement' },
    { id: 'CREDITED', label: 'Settled & Credited' },
  ]

  const driverTypes: { id: DriverTypeFilter; label: string }[] = [
    { id: 'ALL', label: 'All Models' },
    { id: 'SALARIED', label: 'Salaried' },
    { id: 'COMMISSION', label: 'Commission' },
    { id: 'OUTSOURCED', label: 'Outsourced' },
  ]

  return (
    <div className="space-y-6">
      {/* Payout Settlement KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Active Drivers</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight">
            {summary.totalDriversActive}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">{summary.totalTripsCompleted} trips executed</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Gross Trip Earnings</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-text-muted mr-0.5 shrink-0" />
            <span className="truncate">{grossTripEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Base driver revenue share</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Approved Expenses</span>
          <span className="text-lg sm:text-xl font-bold text-blue-600 tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-blue-400 mr-0.5 shrink-0" />
            <span className="truncate">{approvedExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Tolls, parking, permits</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Total Net Payable</span>
          <span className="text-lg sm:text-xl font-bold text-primary tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-primary/70 mr-0.5 shrink-0" />
            <span className="truncate">{netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Gross + Expenses</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Paid to Wallet</span>
          <span className="text-lg sm:text-xl font-bold text-emerald-600 tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-400 mr-0.5 shrink-0" />
            <span className="truncate">{paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Disbursed balance</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Pending Settlement</span>
          <span className="text-lg sm:text-xl font-bold text-amber-600 tracking-tight flex items-center">
            <IndianRupee className="w-3.5 h-3.5 text-amber-400 mr-0.5 shrink-0" />
            <span className="truncate">{pendingSettlement.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Outstanding payout</p>
        </div>
      </div>

      {/* Payout Breakdown by Driver Model (PRD FR-506 / FR-513) */}
      {summary.breakdownByType && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-surface border border-border shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-text-muted block">Salaried Drivers</span>
              <span className="text-sm font-bold text-text tabular-nums">
                ₹{summary.breakdownByType.salaried.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              {summary.totalFixedSalaries !== undefined && summary.totalFixedSalaries > 0 && (
                <span className="text-[10px] text-text-muted block mt-0.5 tabular-nums">
                  Fixed Salary: ₹{summary.totalFixedSalaries.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              )}
            </div>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-page border border-border text-text-muted">
              Fixed + 25% Share
            </span>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-border shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-text-muted block">Commission Drivers</span>
              <span className="text-sm font-bold text-text tabular-nums">
                ₹{summary.breakdownByType.commission.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-info-bg border border-info-border text-primary">
              Per-Trip Share
            </span>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-border shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-text-muted block">Outsourced Drivers</span>
              <span className="text-sm font-bold text-text tabular-nums">
                ₹{summary.breakdownByType.outsourced.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-page border border-border text-text-muted">
              Vendor / Partner
            </span>
          </div>
        </div>
      )}

      {/* Driver Settlement Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Table Filter Tabs */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs bg-surface">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold text-text">Settlement Status:</span>
            <div className="flex flex-wrap items-center gap-1">
              {statuses.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStatus(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    selectedStatus === s.id
                      ? 'bg-primary text-white shadow-2xs'
                      : 'bg-page hover:bg-border/60 text-text-muted hover:text-text border border-border/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-text">Driver Model:</span>
            <div className="flex flex-wrap items-center gap-1">
              {driverTypes.map((dt) => (
                <button
                  key={dt.id}
                  type="button"
                  onClick={() => onSelectDriverType(dt.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    selectedDriverType === dt.id
                      ? 'bg-primary text-white shadow-2xs'
                      : 'bg-page hover:bg-border/60 text-text-muted hover:text-text border border-border/60'
                  }`}
                >
                  {dt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/70 text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Driver Code & Name</th>
                <th className="py-3 px-4">Model</th>
                <th className="py-3 px-4 text-right">Base Salary</th>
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
                  <td colSpan={10} className="text-center py-16 text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <Wallet className="w-8 h-8 text-text-muted/40 mb-2" />
                      <p className="font-semibold text-text">No driver settlements found</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        No settlements match the selected status filter.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isExpanded = expandedDriverId === item.driverId
                  const rowStatus = item.payoutStatus ?? (item.pendingBalance > 0 ? 'PENDING' : 'CREDITED')
                  return (
                    <Fragment key={item.driverId}>
                      <tr
                        data-testid={`driver-payout-row-${item.driverId}`}
                        className="hover:bg-page/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Toggle trip breakdown for ${item.driverName}`}
                              onClick={() =>
                                setExpandedDriverId(isExpanded ? null : item.driverId)
                              }
                              className="p-1 rounded-md hover:bg-page text-text-muted cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <div className="p-1.5 rounded-lg bg-page border border-border text-text-muted">
                              <User className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="font-bold text-text text-xs block">{item.driverName}</span>
                              <span className="font-mono text-[10px] text-text-muted block">{item.driverCode}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-page border border-border text-text">
                            {DRIVER_TYPE_LABEL[item.driverType] ?? item.driverType}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-text-muted">
                          {item.driverType === 'SALARIED' && (item.fixedSalary ?? 0) > 0
                            ? `₹${(item.fixedSalary ?? 0).toFixed(2)}`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-page border border-border text-text">
                            {item.tripsCompleted}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-text text-xs">
                          ₹{item.grossTripEarnings.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-blue-600 font-semibold text-xs">
                          ₹{item.expensesReimbursed.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-text text-xs">
                          ₹{item.netPayable.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-emerald-600 font-semibold text-xs">
                          ₹{item.paidAmount.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-xs">
                          {item.pendingBalance > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 border border-amber-500/20">
                              ₹{item.pendingBalance.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-text-muted font-normal">₹0.00</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                              rowStatus === 'CREDITED'
                                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                            }`}
                          >
                            {rowStatus === 'CREDITED' ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            ) : (
                              <Clock className="w-3 h-3 shrink-0" />
                            )}
                            <span>{rowStatus}</span>
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <DriverTripsExpandRow
                          driverId={item.driverId}
                          startDate={startDate}
                          endDate={endDate}
                          regionId={regionId}
                        />
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
