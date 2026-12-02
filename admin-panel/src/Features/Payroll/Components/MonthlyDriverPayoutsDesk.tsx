import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useState, useEffect } from 'react'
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
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { Button } from '@/Components/Ui'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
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
import { formatCurrency, formatPeriodHuman } from '../Utils/Formatters'
import type { MonthlyPayoutStatus, MonthlyDriverPayoutItem } from '../Types'

function getCurrentUtcMonth(): string {
  return new Date().toISOString().slice(0, 7)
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
  const location = useLocation()
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const { can } = usePermission()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const debouncedSearch = useDebounce(search, 300)
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  useEffect(() => {
    const trimmed = debouncedSearch.trim()
    const currentQ = searchParams.get('q') ?? ''
    if (trimmed === currentQ) return
    updateParams((next) => {
      if (trimmed) next.set('q', trimmed)
      else next.delete('q')
      next.delete('page')
    })
  }, [debouncedSearch, searchParams, updateParams])

  const filterValues: MonthlyPayoutFilterValues = {
    month: searchParams.get('month') || getCurrentUtcMonth(),
    status: (searchParams.get('status') as MonthlyPayoutFilterValues['status']) || 'ALL',
    limit: Number(searchParams.get('limit')) || 20,
  }
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const setPage = (nextPage: number | ((p: number) => number)) => {
    const resolved = typeof nextPage === 'function' ? nextPage(page) : nextPage
    updateParams((next) => {
      if (resolved <= 1) next.delete('page')
      else next.set('page', String(resolved))
    })
  }

  // Action modal state for Hold
  const [holdingDriver, setHoldingDriver] = useState<MonthlyDriverPayoutItem | null>(null)
  const [holdReason, setHoldReason] = useState('')
  const [settlingDriverId, setSettlingDriverId] = useState<string | null>(null)

  // Query monthly payouts
  const { data, isLoading, isFetching, isError, refetch } = useMonthlyDriverPayouts({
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
    updateParams((next) => {
      if (newFilters.month && newFilters.month !== getCurrentUtcMonth()) {
        next.set('month', newFilters.month)
      } else {
        next.delete('month')
      }
      if (newFilters.status && newFilters.status !== 'ALL') {
        next.set('status', newFilters.status)
      } else {
        next.delete('status')
      }
      if (newFilters.limit && newFilters.limit !== 20) {
        next.set('limit', String(newFilters.limit))
      } else {
        next.delete('limit')
      }
      next.delete('page')
    })
  }

  const handleResetFilters = () => {
    setSearch('')
    updateParams((next) => {
      next.delete('month')
      next.delete('status')
      next.delete('limit')
      next.delete('q')
      next.delete('page')
    })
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

      {/* Driver Monthly Payouts Cards List (Responsive & Clear across all devices) */}
      <div className="space-y-3">
        {/* Header Count Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-text-muted px-1">
          <span className="font-medium">
            {items.length > 0 ? (
              <>
                Showing <span className="font-semibold text-text">{items.length}</span> driver {items.length === 1 ? 'payout' : 'payouts'} for <span className="font-semibold text-text">{formatPeriodHuman(filterValues.month)}</span>
              </>
            ) : null}
          </span>
          <span className="text-[11px] text-text-muted">
            Click any card to inspect itemized journeys &amp; receipts
          </span>
        </div>

        {isError ? (
          <QueryErrorState
            title="Failed to load monthly payouts"
            message="Could not fetch driver monthly payout records. Please try again."
            onRetry={() => void refetch()}
          />
        ) : isLoading ? (
          <div className="bg-surface border border-border rounded-2xl p-16 text-center text-text-muted shadow-card flex flex-col items-center justify-center gap-2">
            <Spinner className="w-6 h-6 text-primary" />
            <span className="text-xs font-medium text-text-muted">Loading driver monthly payouts...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-16 text-center text-text-muted shadow-card flex flex-col items-center justify-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-1">
              <FileText className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-text">No monthly payouts found</p>
            <p className="text-xs text-text-muted max-w-sm">
              No driver payout records match your filter criteria for period {filterValues.month}.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((row) => {
              const isSettlingThis = settlingDriverId === row.driverId
              const isSettled = row.status === 'SETTLED'
              const isOnHold = row.status === 'ON_HOLD'
              const outstandingNum =
                typeof row.outstandingAmount === 'number'
                  ? row.outstandingAmount
                  : parseFloat(row.outstandingAmount) || 0

              return (
                <div
                  key={row.driverId}
                  data-testid={`driver-payout-card-${row.driverId}`}
                  className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-card hover:shadow-lg hover:border-primary/40 transition-all flex flex-col gap-3.5 cursor-pointer group"
                  onClick={() =>
                    navigate(`/payroll/monthly/${row.driverId}?month=${filterValues.month}`, {
                      state: { from: `${location.pathname}${location.search}` },
                    })
                  }
                >
                  {/* Card Header: Driver Info, Period Pill & Status Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 sm:mt-0">
                        {row.driverName ? row.driverName.charAt(0).toUpperCase() : 'D'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-text text-sm sm:text-base tracking-tight group-hover:text-primary transition-colors">
                            {row.driverName}
                          </span>
                          <span
                            title={row.driverId}
                            className="text-[11px] font-mono font-medium text-text-muted bg-page px-2 py-0.5 rounded-md border border-border"
                          >
                            {row.driverCode ? `Code: ${row.driverCode}` : `ID: ${row.driverId.slice(0, 8)}...`}
                          </span>
                          <span className="text-[11px] font-medium text-text-muted bg-page px-2 py-0.5 rounded-md border border-border">
                            {formatPeriodHuman(row.period)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto pl-12 sm:pl-0">
                      {getStatusBadge(row.status)}
                    </div>
                  </div>

                  {/* Card Metrics Grid: 2 columns on mobile, 3 columns on tablet, 6 on desktop */}
                  <div className="grid grid-cols-2 min-[640px]:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 py-0.5">
                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        COMPLETED TRIPS
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-text mt-0.5 truncate">
                        {row.totalTrips} {row.totalTrips === 1 ? 'trip' : 'trips'}
                      </p>
                    </div>

                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        TRIP EARNINGS
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-text mt-0.5 truncate font-mono">
                        {formatCurrency(row.totalTripEarnings)}
                      </p>
                    </div>

                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        APPROVED EXPENSES
                      </p>
                      <p className="text-xs sm:text-sm font-medium text-text-muted mt-0.5 truncate font-mono">
                        {formatCurrency(row.totalExpenses)}
                      </p>
                    </div>

                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        NET PAYOUT
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-primary mt-0.5 truncate font-mono">
                        {formatCurrency(row.netPayoutAmount)}
                      </p>
                    </div>

                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        OUTSTANDING DUE
                      </p>
                      <p
                        className={`text-xs sm:text-sm font-extrabold mt-0.5 truncate font-mono ${
                          outstandingNum > 0 ? 'text-emerald-600' : 'text-text-muted'
                        }`}
                      >
                        {formatCurrency(row.outstandingAmount)}
                      </p>
                    </div>

                    <div className="bg-page/70 rounded-xl p-2.5 sm:p-3 border border-border/60 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                        WALLET BALANCE
                      </p>
                      <p className="text-xs sm:text-sm font-medium text-text-muted mt-0.5 truncate font-mono">
                        {formatCurrency(row.walletBalance)}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Summary Subtext & Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
                    <div className="text-xs text-text-muted flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/40 shrink-0" />
                      <span>Click card or &ldquo;View Trips&rdquo; to inspect itemized journeys</span>
                    </div>

                    {/* Actions */}
                    <div
                      className="flex items-center gap-2 self-end sm:self-auto shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          navigate(`/payroll/monthly/${row.driverId}?month=${filterValues.month}`, {
                            state: { from: `${location.pathname}${location.search}` },
                          })
                        }
                        className="text-xs h-8 px-3 rounded-xl border-border hover:bg-page"
                        title="View itemized trips breakdown"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1 text-text-muted" />
                        View Trips
                      </Button>

                      {can('payroll:manage') && (<>
                      <Button
                        size="sm"
                        disabled={isSettled || isOnHold || outstandingNum <= 0 || isSettlingThis}
                        onClick={() => handleSettle(row)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 px-3 rounded-xl disabled:opacity-40 cursor-pointer shadow-xs"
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
                        Settle Payout
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSettled || isOnHold}
                        onClick={() => {
                          setHoldingDriver(row)
                          setHoldReason('')
                        }}
                        className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs h-8 px-2.5 rounded-xl disabled:opacity-40 cursor-pointer"
                        title="Place payout on hold"
                      >
                        <Ban className="w-3.5 h-3.5 mr-1" />
                        Hold
                      </Button>
                      </>)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border border-border rounded-2xl flex items-center justify-between text-xs text-text-muted bg-surface shadow-card">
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
