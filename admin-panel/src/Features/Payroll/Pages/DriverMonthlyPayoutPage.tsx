import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useState } from 'react'
import { useParams, useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Ban,
  Wallet,
  Receipt,
  Car,
  AlertCircle,
  FileText,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/Components/Ui'
import { Spinner } from '@/Components/Ui/Spinner'
import { toast } from '@/Store/UseToastStore'
import { PAYROLL, TRIPS } from '@/Lib/Constants'
import {
  useMonthlyDriverPayoutDetail,
  useSettleMonthlyPayout,
  useHoldMonthlyPayout,
} from '../Hooks/UsePayrollQueries'
import {
  formatCurrency,
  formatPeriodHuman,
  formatTripCode,
  formatEarningsSource,
  formatExpenseType,
} from '../Utils/Formatters'
import type { MonthlyPayoutStatus } from '../Types'

function getCurrentUtcMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

function formatDateTime(isoString: string): string {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

function getStatusBadge(status: MonthlyPayoutStatus) {
  switch (status) {
    case 'SETTLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          SETTLED
        </span>
      )
    case 'ON_HOLD':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          ON HOLD
        </span>
      )
    case 'PENDING':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          PENDING
        </span>
      )
  }
}

export function DriverMonthlyPayoutPage() {
  const { driverId = '' } = useParams<{ driverId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const backTarget = (location.state as { from?: string } | null)?.from || PAYROLL

  const currentMonthParam = searchParams.get('month') || getCurrentUtcMonth()

  const [selectedMonth, setSelectedMonth] = useState(currentMonthParam)
  const { can } = usePermission()
  const [isHoldModalOpen, setIsHoldModalOpen] = useState(false)
  const [holdReason, setHoldReason] = useState('')

  // Query detail
  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch,
  } = useMonthlyDriverPayoutDetail(driverId, currentMonthParam)

  // Mutations
  const settleMutation = useSettleMonthlyPayout()
  const holdMutation = useHoldMonthlyPayout()

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth)
    setSearchParams({ month: newMonth })
  }

  const handleSettle = async () => {
    if (!detail) return
    if (detail.status === 'ON_HOLD') {
      toast.error('Cannot settle payout on hold. Release hold first.')
      return
    }

    const outstanding =
      typeof detail.outstandingAmount === 'number'
        ? detail.outstandingAmount
        : parseFloat(detail.outstandingAmount) || 0

    if (detail.totalTrips === 0 && outstanding <= 0) {
      toast.error('No eligible trips or earnings to settle for this month.')
      return
    }

    try {
      await settleMutation.mutateAsync({
        driverId,
        payload: { month: currentMonthParam },
      })
      toast.success(`Monthly payout approved and settled for ${detail.driverName}`)
      refetch()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to settle monthly payout')
    }
  }

  const handleConfirmHold = async () => {
    if (!detail) return
    try {
      await holdMutation.mutateAsync({
        driverId,
        payload: {
          month: currentMonthParam,
          reason: holdReason.trim() || undefined,
        },
      })
      toast.success(`Payout for ${detail.driverName} has been put ON HOLD`)
      setIsHoldModalOpen(false)
      setHoldReason('')
      refetch()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to put monthly payout on hold')
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Spinner className="w-8 h-8 text-primary" />
        <p className="text-xs font-medium text-text-muted">Loading driver monthly payout details...</p>
      </div>
    )
  }

  if (isError || !detail) {
    return (
      <div className="p-8 bg-surface rounded-2xl border border-border text-center space-y-4 max-w-lg mx-auto mt-12 shadow-card">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-text">Failed to Load Driver Payout</h3>
        <p className="text-xs text-text-muted">
          {error instanceof Error ? error.message : 'Driver payout record could not be loaded.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button variant="outline" size="sm" onClick={() => navigate(backTarget)} className="rounded-xl">
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back to Payroll Desk
          </Button>
          <Button size="sm" onClick={() => refetch()} className="rounded-xl">
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const isSettled = detail.status === 'SETTLED'
  const isOnHold = detail.status === 'ON_HOLD'
  const outstandingNum =
    typeof detail.outstandingAmount === 'number'
      ? detail.outstandingAmount
      : parseFloat(detail.outstandingAmount) || 0

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(backTarget)}
            className="h-9 px-3 text-xs text-text-muted hover:text-text rounded-xl border-border"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back to Payroll
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-text">{detail.driverName}</h2>
              {getStatusBadge(detail.status)}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-text-muted font-mono mt-0.5">
              {detail.driverCode && <span>Code: {detail.driverCode} •</span>}
              <span title={detail.driverId}>
                ID: {detail.driverId.length > 14 ? `${detail.driverId.slice(0, 10)}...` : detail.driverId}
              </span>
              {detail.vehicleType && <span>• Vehicle: {detail.vehicleType}</span>}
            </div>
          </div>
        </div>

        {/* Period Selector & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Input */}
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 bg-surface rounded-xl border border-border cursor-pointer"
            onClick={(e) => {
              const input = e.currentTarget.querySelector('input')
              try {
                input?.showPicker?.()
              } catch {
                input?.focus()
              }
            }}
          >
            <Calendar className="w-3.5 h-3.5 text-text-muted pointer-events-none" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.()
                } catch {
                  // Fallback
                }
              }}
              className="bg-transparent text-xs font-semibold text-text focus:outline-none cursor-pointer"
              aria-label="Select month"
            />
          </div>

          {can('payroll:manage') && (
          <>
          <Button
            variant="outline"
            size="sm"
            disabled={isSettled || isOnHold}
            onClick={() => {
              setIsHoldModalOpen(true)
              setHoldReason('')
            }}
            className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer disabled:opacity-40 rounded-xl h-9 px-3"
          >
            <Ban className="w-3.5 h-3.5 mr-1" />
            Put On Hold
          </Button>

          <Button
            size="sm"
            disabled={isSettled || isOnHold || outstandingNum <= 0 || settleMutation.isPending}
            onClick={handleSettle}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-40 shadow-xs rounded-xl h-9 px-4"
          >
            {settleMutation.isPending ? (
              <Spinner className="w-3.5 h-3.5 mr-1" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            )}
            Approve & Settle
          </Button>
          </>
          )}
        </div>
      </div>

      {/* Audit Banner if Held or Settled */}
      {isOnHold && detail.holdAudit && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-3">
          <Ban className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <div className="text-xs space-y-1">
            <div className="font-bold">Payout Placed On Hold</div>
            <div>
              Held on {formatDateTime(detail.holdAudit.heldAt)}
              {detail.holdAudit.heldByAdminName && ` by ${detail.holdAudit.heldByAdminName}`}.
            </div>
            {detail.holdAudit.reason && (
              <div className="italic text-text">"{detail.holdAudit.reason}"</div>
            )}
          </div>
        </div>
      )}

      {isSettled && detail.settlementAudit && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          <div className="text-xs space-y-1">
            <div className="font-bold">Monthly Payout Settled</div>
            <div>
              Disbursed on {formatDateTime(detail.settlementAudit.settledAt)}
              {detail.settlementAudit.settledByAdminName && ` by ${detail.settlementAudit.settledByAdminName}`}.
              {detail.settlementAudit.batchId && (
                <span className="font-mono ml-1.5">(Batch: {detail.settlementAudit.batchId})</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="bg-surface p-2.5 sm:p-3 rounded-xl border border-border shadow-card space-y-1">
          <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">COMPLETED TRIPS</div>
          <div className="text-base sm:text-xl font-bold text-text flex items-center gap-1.5">
            <Car className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{detail.totalTrips}</span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-text-muted truncate">{formatPeriodHuman(detail.period)}</div>
        </div>

        <div className="bg-surface p-2.5 sm:p-3 rounded-xl border border-border shadow-card space-y-1">
          <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">TRIP EARNINGS</div>
          <div className="text-base sm:text-xl font-bold text-text font-mono truncate">
            {formatCurrency(detail.totalTripEarnings)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-text-muted truncate">Base earnings credited</div>
        </div>

        <div className="bg-surface p-2.5 sm:p-3 rounded-xl border border-border shadow-card space-y-1">
          <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">APPROVED EXPENSES</div>
          <div className="text-base sm:text-xl font-bold text-text-muted font-mono truncate">
            {formatCurrency(detail.totalExpenses)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-text-muted truncate">Tolls, parking &amp; permits</div>
        </div>

        <div className="bg-surface p-2.5 sm:p-3 rounded-xl border border-border shadow-card space-y-1">
          <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">OUTSTANDING DUE</div>
          <div className="text-base sm:text-xl font-bold text-emerald-600 font-mono truncate">
            {formatCurrency(detail.outstandingAmount)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-text-muted truncate">Ready for settlement</div>
        </div>

        <div className="bg-surface p-2.5 sm:p-3 rounded-xl border border-border shadow-card space-y-1">
          <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">WALLET BALANCE</div>
          <div className="text-base sm:text-xl font-bold text-text font-mono flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="truncate">{formatCurrency(detail.walletBalance)}</span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-text-muted truncate">Current driver wallet balance</div>
        </div>
      </div>

      {/* Itemized Trips Breakdown */}
      <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-card">
        <div className="p-4 border-b border-border flex items-center justify-between bg-page/40">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-text">Itemized Trips &amp; Expenses</h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-page border border-border text-text-muted">
              {detail.trips?.length || 0} {(detail.trips?.length || 0) === 1 ? 'trip' : 'trips'}
            </span>
          </div>
          <span className="text-[11px] text-text-muted">
            Verified journeys completed in this billing cycle
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3.5 px-4 font-bold text-text-muted">TRIP &amp; ORDER ID</th>
                <th className="py-3.5 px-4 font-bold text-text-muted">COMPLETED AT</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">DRIVER EARNINGS</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">APPROVED EXPENSES</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">NET PAYOUT</th>
                <th className="py-3.5 px-4 font-bold text-text-muted">ITEMIZED EXPENSES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {!detail.trips || detail.trips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-1">
                        <Car className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-text">No completed trips found</p>
                      <p className="text-xs text-text-muted">
                        Driver had 0 completed trips in {formatPeriodHuman(detail.period)}.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                detail.trips.map((trip) => (
                  <tr key={trip.tripId} className="hover:bg-page/70 transition-colors">
                    {/* Trip ID */}
                    <td className="py-3.5 px-4">
                      <Link
                        to={`${TRIPS}/${trip.tripId}`}
                        title="View trip details"
                        className="inline-flex items-center gap-1 font-mono font-bold text-primary hover:underline"
                      >
                        <span>{formatTripCode(trip.tripId, trip.tripCode)}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </Link>
                      {trip.orderId && (
                        <div className="text-[11px] text-text-muted font-mono mt-0.5">
                          Order: {trip.orderId.length > 20 ? `#ORD-${trip.orderId.slice(0, 8).toUpperCase()}` : trip.orderId}
                        </div>
                      )}
                    </td>

                    {/* Completion Time */}
                    <td className="py-3.5 px-4 text-text-muted font-mono text-xs">
                      {formatDateTime(trip.completionTime)}
                    </td>

                    {/* Driver Earnings */}
                    <td className="py-3.5 px-4 text-right font-semibold text-text whitespace-nowrap">
                      {formatCurrency(trip.driverEarnings)}
                      {trip.earningsSource && (
                        <div className="text-[10px] text-text-muted font-normal mt-0.5">
                          {formatEarningsSource(trip.earningsSource)}
                        </div>
                      )}
                    </td>

                    {/* Approved Expenses */}
                    <td className="py-3.5 px-4 text-right font-medium text-text-muted whitespace-nowrap">
                      {formatCurrency(trip.totalExpenses)}
                    </td>

                    {/* Net Payout */}
                    <td className="py-3.5 px-4 text-right font-bold text-primary whitespace-nowrap">
                      {formatCurrency(trip.netContribution)}
                    </td>

                    {/* Itemized Expenses Breakdown */}
                    <td className="py-3.5 px-4">
                      {!trip.expenses || trip.expenses.length === 0 ? (
                        <span className="text-xs text-text-muted italic">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 max-w-sm">
                          {trip.expenses.map((exp) => {
                            const expenseTypeName = formatExpenseType(exp.type || exp.expenseType, exp.description)
                            const amountVal = exp.approvedAmount ?? exp.amount
                            return (
                              <span
                                key={exp.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border font-medium ${
                                  exp.status === 'APPROVED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : exp.status === 'REJECTED'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200 line-through'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                                title={`${expenseTypeName} - ${exp.status}: ${formatCurrency(amountVal)}`}
                              >
                                <Receipt className="w-2.5 h-2.5" />
                                <span>{expenseTypeName}:</span>
                                <span className="font-bold">{formatCurrency(amountVal)}</span>
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hold Modal */}
      {isHoldModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-2xs"
            onClick={() => setIsHoldModalOpen(false)}
          />
          <div className="relative bg-surface rounded-2xl border border-border shadow-card p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-text">Put Driver Payout On Hold</h3>
                <p className="text-xs text-text-muted">
                  Temporarily pause this payout for administrative review.
                </p>
              </div>
            </div>

            <p className="text-xs text-text-muted">
              Holding this payout blocks automated or manual disbursements for{' '}
              <span className="font-semibold text-text">{detail.driverName}</span> for{' '}
              <span className="font-mono text-text">{currentMonthParam}</span> until reviewed and released.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="hold-reason-textarea" className="text-xs font-semibold text-text">
                Hold Reason (Optional)
              </label>
              <textarea
                id="hold-reason-textarea"
                rows={3}
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="e.g., Audit pending dispute on airport parking receipt..."
                className="w-full text-xs p-3 rounded-xl bg-page border border-border text-text placeholder:text-text-muted/60 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsHoldModalOpen(false)}
                className="rounded-xl text-xs h-9"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmHold}
                disabled={holdMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold h-9"
              >
                {holdMutation.isPending ? 'Holding...' : 'Confirm Hold'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
