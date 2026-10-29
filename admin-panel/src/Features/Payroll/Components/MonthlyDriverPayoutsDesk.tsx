import { useState } from 'react'
import {
  Search,
  Filter,
  Eye,
  CheckCircle2,
  AlertCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FileText,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/Components/Ui'
import { Spinner } from '@/Components/Ui/Spinner'
import { toast } from '@/Store/UseToastStore'
import { useDebounce } from '@/Hooks/UseDebounce'
import {
  useMonthlyDriverPayouts,
  useSettleMonthlyPayout,
  useHoldMonthlyPayout,
} from '../Hooks/UsePayrollQueries'
import {
  MonthlyPayoutFilterDrawer,
  type MonthlyPayoutFilterValues,
} from './MonthlyPayoutFilterDrawer'
import type { MonthlyPayoutStatus, MonthlyDriverPayoutItem } from '../Types'

function getCurrentUtcMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function getStatusBadge(status: MonthlyPayoutStatus) {
  switch (status) {
    case 'SETTLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          SETTLED
        </span>
      )
    case 'ON_HOLD':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          ON HOLD
        </span>
      )
    case 'PENDING':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          PENDING
        </span>
      )
  }
}

export function MonthlyDriverPayoutsDesk() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [page, setPage] = useState(1)

  // Filters state
  const [filterValues, setFilterValues] = useState<MonthlyPayoutFilterValues>({
    month: getCurrentUtcMonth(),
    status: 'ALL',
    limit: 20,
  })

  // Action modal state for Hold
  const [holdingDriver, setHoldingDriver] = useState<MonthlyDriverPayoutItem | null>(null)
  const [holdReason, setHoldReason] = useState('')
  const [settlingDriverId, setSettlingDriverId] = useState<string | null>(null)

  // Query monthly payouts
  const { data, isLoading, isFetching, refetch } = useMonthlyDriverPayouts({
    month: filterValues.month,
    search: debouncedSearch.trim() || undefined,
    status: filterValues.status,
    page,
    limit: filterValues.limit,
  })

  // Mutations
  const settleMutation = useSettleMonthlyPayout()
  const holdMutation = useHoldMonthlyPayout()

  const items = data?.items || []
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 }

  const handleApplyFilters = (newFilters: MonthlyPayoutFilterValues) => {
    setFilterValues(newFilters)
    setPage(1)
  }

  const handleResetFilters = () => {
    setFilterValues({
      month: getCurrentUtcMonth(),
      status: 'ALL',
      limit: 20,
    })
    setPage(1)
    setSearch('')
  }

  const handleSettle = async (driver: MonthlyDriverPayoutItem) => {
    if (driver.status === 'ON_HOLD') {
      toast.error('Cannot settle payout on hold. Release hold first.')
      return
    }
    const outstanding =
      typeof driver.outstandingAmount === 'number'
        ? driver.outstandingAmount
        : parseFloat(driver.outstandingAmount) || 0

    if (driver.totalTrips === 0 && outstanding <= 0) {
      toast.error('No eligible trips or earnings to settle for this month.')
      return
    }

    try {
      setSettlingDriverId(driver.driverId)
      await settleMutation.mutateAsync({
        driverId: driver.driverId,
        payload: { month: filterValues.month },
      })
      toast.success(`Payout settled successfully for ${driver.driverName}`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to settle monthly payout')
    } finally {
      setSettlingDriverId(null)
    }
  }

  const handleConfirmHold = async () => {
    if (!holdingDriver) return
    try {
      await holdMutation.mutateAsync({
        driverId: holdingDriver.driverId,
        payload: {
          month: filterValues.month,
          reason: holdReason.trim() || undefined,
        },
      })
      toast.success(`Payout for ${holdingDriver.driverName} has been put ON HOLD`)
      setHoldingDriver(null)
      setHoldReason('')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to hold monthly payout')
    }
  }

  const activeFiltersCount =
    (filterValues.status !== 'ALL' ? 1 : 0) +
    (filterValues.month !== getCurrentUtcMonth() ? 1 : 0) +
    (filterValues.limit !== 20 ? 1 : 0)

  return (
    <div className="space-y-4">
      {/* Top Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-4 rounded-2xl border border-border">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search driver by name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="w-full pl-9 pr-4 py-2 bg-page border border-border rounded-xl text-xs font-medium text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>

        {/* Filter Trigger & Actions */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsFilterOpen(true)}
            className="relative flex items-center gap-1.5 text-xs font-semibold cursor-pointer h-9 px-3 rounded-xl border-border hover:bg-page"
          >
            <Filter className="w-3.5 h-3.5 text-text-muted" />
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span className="flex items-center justify-center w-5 h-5 bg-primary text-white text-[10px] rounded-full font-bold ml-1">
                {activeFiltersCount}
              </span>
            )}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 text-xs h-9 px-3 rounded-xl cursor-pointer"
            aria-label="Refresh payouts"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* High-Fidelity Data Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3.5 px-4 font-bold text-text-muted">DRIVER</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-center">PERIOD</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-center">TRIPS</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">CREDITED EARNINGS</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">APPROVED EXPENSES</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">NET PAYOUT</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">OUTSTANDING</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right whitespace-nowrap">WALLET BALANCE</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-center">STATUS</th>
                <th className="py-3.5 px-4 font-bold text-text-muted text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Spinner className="w-6 h-6 text-primary" />
                      <span className="text-xs font-medium text-text-muted">Loading driver monthly payouts...</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-1">
                        <FileText className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-text">No monthly payouts found</p>
                      <p className="text-xs text-text-muted max-w-sm">
                        No driver payout records match your filter criteria for period {filterValues.month}.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isSettlingThis = settlingDriverId === row.driverId
                  const isSettled = row.status === 'SETTLED'
                  const isOnHold = row.status === 'ON_HOLD'
                  const outstandingNum =
                    typeof row.outstandingAmount === 'number'
                      ? row.outstandingAmount
                      : parseFloat(row.outstandingAmount) || 0

                  return (
                    <tr
                      key={row.driverId}
                      className="hover:bg-page/70 transition-colors cursor-pointer group"
                      onClick={() => navigate(`/payroll/monthly/${row.driverId}?month=${filterValues.month}`)}
                    >
                      {/* Driver */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-text">{row.driverName}</div>
                        <div className="text-[11px] text-text-muted font-mono mt-0.5">
                          {row.driverCode || row.driverId}
                        </div>
                      </td>

                      {/* Period */}
                      <td className="py-3.5 px-4 text-center font-mono text-xs text-text-muted">
                        {row.period}
                      </td>

                      {/* Trips */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-page border border-border font-bold text-text text-xs">
                          {row.totalTrips}
                        </span>
                      </td>

                      {/* Credited Earnings */}
                      <td className="py-3.5 px-4 text-right font-semibold text-text whitespace-nowrap">
                        {formatCurrency(row.totalTripEarnings)}
                      </td>

                      {/* Approved Expenses */}
                      <td className="py-3.5 px-4 text-right font-medium text-text-muted whitespace-nowrap">
                        {formatCurrency(row.totalExpenses)}
                      </td>

                      {/* Net Payout */}
                      <td className="py-3.5 px-4 text-right font-bold text-primary whitespace-nowrap">
                        {formatCurrency(row.netPayoutAmount)}
                      </td>

                      {/* Outstanding */}
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-600 whitespace-nowrap">
                        {formatCurrency(row.outstandingAmount)}
                      </td>

                      {/* Wallet Balance */}
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-text-muted whitespace-nowrap">
                        {formatCurrency(row.walletBalance)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(row.status)}
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Trips Detail */}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate(`/payroll/monthly/${row.driverId}?month=${filterValues.month}`)
                            }
                            className="text-xs h-7 px-2.5 rounded-lg border-border hover:bg-page"
                            title="View itemized trips breakdown"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1 text-text-muted" />
                            Trips
                          </Button>

                          {/* Settle (Approve) */}
                          <Button
                            size="sm"
                            disabled={isSettled || isOnHold || outstandingNum <= 0 || isSettlingThis}
                            onClick={() => handleSettle(row)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-7 px-2.5 rounded-lg disabled:opacity-40 cursor-pointer shadow-xs"
                            title={
                              isOnHold
                                ? 'Payout is on hold'
                                : isSettled
                                ? 'Already settled'
                                : 'Approve and settle monthly payout'
                            }
                          >
                            {isSettlingThis ? (
                              <Spinner className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            )}
                            Settle
                          </Button>

                          {/* Hold */}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isSettled || isOnHold}
                            onClick={() => {
                              setHoldingDriver(row)
                              setHoldReason('')
                            }}
                            className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs h-7 px-2 rounded-lg disabled:opacity-40 cursor-pointer"
                            title="Place payout on hold"
                          >
                            <Ban className="w-3.5 h-3.5 mr-1" />
                            Hold
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-border flex items-center justify-between text-xs text-text-muted bg-page/50">
            <div>
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} drivers)
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-2 text-xs rounded-lg"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-2 text-xs rounded-lg"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Drawer */}
      <MonthlyPayoutFilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filterValues}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
      />

      {/* Hold Reason Modal */}
      {holdingDriver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-2xs"
            onClick={() => setHoldingDriver(null)}
          />
          <div className="relative bg-surface rounded-2xl border border-border shadow-card p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-text">Put Monthly Payout On Hold</h3>
                <p className="text-xs text-text-muted">{holdingDriver.driverName}</p>
              </div>
            </div>
            <p className="text-xs text-text-muted">
              Placing <span className="font-semibold text-text">{holdingDriver.driverName}</span> on hold
              blocks settlements for period <span className="font-mono text-text">{filterValues.month}</span> until
              reviewed.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text">Audit Reason (Optional)</label>
              <textarea
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="e.g. Disputed expenses, missing logs, compliance verification"
                rows={3}
                className="w-full px-3 py-2 bg-page border border-border rounded-xl text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHoldingDriver(null)}
                className="text-xs rounded-xl"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmHold}
                disabled={holdMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl"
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
