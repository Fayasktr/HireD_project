import { useState, useMemo } from 'react'
import { Search, DollarSign, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { useDebounce } from '@/Hooks/UseDebounce'
import { SettleBatchModal } from './SettleBatchModal'
import {
  DriverSettlementFilterDrawer,
  type DriverSettlementFilterValues,
} from './DriverSettlementFilterDrawer'
import type { DriverSettlementItem } from '../Types'

interface DriverSettlementDeskProps {
  settlements: DriverSettlementItem[]
  isLoading?: boolean
  onSettleBatch: (payload: { driverIds: string[]; idempotencyKey: string; notes?: string }) => Promise<void>
  isSettling?: boolean
}

export function DriverSettlementDesk({
  settlements,
  isLoading,
  onSettleBatch,
  isSettling,
}: DriverSettlementDeskProps) {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [filterValues, setFilterValues] = useState<DriverSettlementFilterValues>({
    status: 'PENDING',
    month: '',
    pendingAmountFilter: 'ALL',
    tripsFilter: 'ALL',
  })
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false)

  // Filter settlements
  const filteredSettlements = useMemo(() => {
    return settlements.filter((item) => {
      const matchesStatus = filterValues.status === 'ALL' || item.status === filterValues.status

      let matchesMonth = true
      if (filterValues.month) {
        matchesMonth = Boolean(item.lastSettledAt && item.lastSettledAt.startsWith(filterValues.month))
      }

      let matchesAmount = true
      if (filterValues.pendingAmountFilter === 'HAS_PENDING') {
        matchesAmount = item.pendingAmount > 0
      } else if (filterValues.pendingAmountFilter === 'HIGH_DUE') {
        matchesAmount = item.pendingAmount >= 5000
      }

      let matchesTrips = true
      if (filterValues.tripsFilter === 'WITH_TRIPS') {
        matchesTrips = item.eligibleTripsCount > 0
      }

      const q = debouncedSearch.toLowerCase().trim()
      const matchesSearch =
        !q ||
        item.driverName.toLowerCase().includes(q) ||
        item.driverCode.toLowerCase().includes(q) ||
        item.phone.includes(q)

      return matchesStatus && matchesMonth && matchesAmount && matchesTrips && matchesSearch
    })
  }, [settlements, filterValues, debouncedSearch])

  const activeFiltersCount =
    (filterValues.status !== 'ALL' ? 1 : 0) +
    (filterValues.month ? 1 : 0) +
    (filterValues.pendingAmountFilter !== 'ALL' ? 1 : 0) +
    (filterValues.tripsFilter !== 'ALL' ? 1 : 0)

  const hasExtraFilters =
    Boolean(filterValues.month) ||
    filterValues.pendingAmountFilter !== 'ALL' ||
    filterValues.tripsFilter !== 'ALL'

  // Selected driver objects
  const selectedDrivers = useMemo(() => {
    return settlements.filter((d) => selectedIds.has(d.driverId))
  }, [settlements, selectedIds])

  const selectedTotal = useMemo(() => {
    return selectedDrivers.reduce((sum, d) => sum + d.pendingAmount, 0)
  }, [selectedDrivers])

  // Select all eligible visible
  const eligibleVisibleDrivers = useMemo(() => {
    return filteredSettlements.filter((d) => d.status === 'PENDING' && d.pendingAmount > 0)
  }, [filteredSettlements])

  const isAllEligibleSelected =
    eligibleVisibleDrivers.length > 0 &&
    eligibleVisibleDrivers.every((d) => selectedIds.has(d.driverId))

  const handleToggleSelectAll = () => {
    if (isAllEligibleSelected) {
      setSelectedIds(new Set())
    } else {
      const next = new Set<string>()
      eligibleVisibleDrivers.forEach((d) => next.add(d.driverId))
      setSelectedIds(next)
    }
  }

  const handleToggleSingle = (driverId: string) => {
    const next = new Set(selectedIds)
    if (next.has(driverId)) {
      next.delete(driverId)
    } else {
      next.add(driverId)
    }
    setSelectedIds(next)
  }

  return (
    <div className="space-y-4">
      {/* Top Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-border">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
          <input
            type="text"
            placeholder="Search driver name, DRV code, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-surface-muted/50 border border-border rounded-lg text-sm text-foreground focus:ring-1 focus:ring-primary focus:border-primary"
          />
        </div>

        {/* Status Filters & Drawer Trigger */}
        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1">
            {(['ALL', 'PENDING', 'SETTLED', 'HELD'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterValues((prev) => ({ ...prev, status: st }))}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  filterValues.status === st
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-surface-muted text-foreground-muted hover:text-foreground'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant={activeFiltersCount > 0 ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer h-8.5 px-3 rounded-lg border border-border hover:bg-surface-muted"
            aria-label="Filters"
            data-testid="open-settlement-filters-button"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span
                data-testid="active-filter-count-badge"
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeFiltersCount > 0 && filterValues.status !== 'ALL'
                    ? 'bg-white text-primary'
                    : 'bg-primary text-white'
                }`}
              >
                {activeFiltersCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {hasExtraFilters && (
        <div className="bg-surface/80 rounded-xl border border-border p-2.5 px-3 flex flex-wrap items-center gap-2 text-xs shadow-2xs">
          <span className="text-foreground-muted text-[11px] font-medium mr-1 flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-primary" /> Active filters:
          </span>

          {filterValues.month && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-medium">
              Month: {filterValues.month}
              <button
                type="button"
                onClick={() => setFilterValues((prev) => ({ ...prev, month: '' }))}
                className="hover:text-primary-dark cursor-pointer ml-0.5"
                aria-label="Remove month filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filterValues.pendingAmountFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-medium">
              Balance: {filterValues.pendingAmountFilter === 'HAS_PENDING' ? 'Pending Dues' : '≥ ₹5,000'}
              <button
                type="button"
                onClick={() => setFilterValues((prev) => ({ ...prev, pendingAmountFilter: 'ALL' }))}
                className="hover:text-primary-dark cursor-pointer ml-0.5"
                aria-label="Remove balance filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filterValues.tripsFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-medium">
              Trips: Has Trips (≥ 1)
              <button
                type="button"
                onClick={() => setFilterValues((prev) => ({ ...prev, tripsFilter: 'ALL' }))}
                className="hover:text-primary-dark cursor-pointer ml-0.5"
                aria-label="Remove trips filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              setFilterValues({
                status: 'PENDING',
                month: '',
                pendingAmountFilter: 'ALL',
                tripsFilter: 'ALL',
              })
            }
            className="text-[11px] font-semibold text-primary hover:underline ml-auto cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Floating Batch Action Bar when drivers selected */}
      {selectedIds.size > 0 && (
        <div className="bg-primary/10 border border-primary/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center font-bold font-mono">
              {selectedIds.size}
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                {selectedIds.size} Driver{selectedIds.size > 1 ? 's' : ''} Selected for Batch Settlement
              </div>
              <div className="text-xs text-foreground-muted">
                Total payout balance:{' '}
                <span className="font-mono font-bold text-foreground">
                  ₹{selectedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setIsSettleModalOpen(true)}
              className="flex items-center gap-1.5"
            >
              <DollarSign className="w-4 h-4" />
              <span>Disperse Selected Batch</span>
            </Button>
          </div>
        </div>
      )}

      {/* Settlements Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted uppercase font-semibold">
              <tr>
                <th className="p-4 w-12">
                  <input
                    type="checkbox"
                    checked={isAllEligibleSelected}
                    onChange={handleToggleSelectAll}
                    disabled={eligibleVisibleDrivers.length === 0}
                    aria-label="Select all eligible drivers"
                    className="w-4 h-4 rounded accent-primary cursor-pointer disabled:opacity-40"
                  />
                </th>
                <th className="p-4">Driver Code & Name</th>
                <th className="p-4">Eligible Trips</th>
                <th className="p-4">Pending Settlement</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-foreground-muted">
                    Loading driver settlement records...
                  </td>
                </tr>
              ) : filteredSettlements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-foreground-muted">
                    No driver settlements found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredSettlements.map((item) => {
                  const isSelected = selectedIds.has(item.driverId)
                  const isEligible = item.status === 'PENDING' && item.pendingAmount > 0

                  return (
                    <tr
                      key={item.driverId}
                      className={`hover:bg-surface-muted/50 transition-colors ${
                        isSelected ? 'bg-primary/5' : ''
                      }`}
                    >
                      <td className="p-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!isEligible}
                          onChange={() => handleToggleSingle(item.driverId)}
                          aria-label={`Select driver ${item.driverName}`}
                          className="w-4 h-4 rounded accent-primary cursor-pointer disabled:opacity-30"
                        />
                      </td>
                      <td className="p-4">
                        <div className="font-semibold text-foreground">{item.driverName}</div>
                        <div className="text-xs text-foreground-muted flex items-center gap-2">
                          <span className="font-mono">{item.driverCode}</span>
                          <span>•</span>
                          <span>{item.phone}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-foreground font-semibold">
                          {item.eligibleTripsCount}
                        </span>{' '}
                        <span className="text-xs text-foreground-muted">trips</span>
                      </td>
                      <td className="p-4">
                        <div className="font-mono font-bold text-foreground">
                          ₹{item.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        {item.lastSettledAt && (
                          <div className="text-[11px] text-foreground-muted">
                            Last: {new Date(item.lastSettledAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            item.status === 'PENDING'
                              ? 'bg-amber-500/10 text-amber-600'
                              : item.status === 'SETTLED'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : 'bg-rose-500/10 text-rose-600'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {isEligible ? (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setSelectedIds(new Set([item.driverId]))
                              setIsSettleModalOpen(true)
                            }}
                            className="text-xs py-1 px-3"
                          >
                            Settle
                          </Button>
                        ) : (
                          <span className="text-xs text-foreground-muted italic">Settled</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Disperse Modal */}
      <SettleBatchModal
        isOpen={isSettleModalOpen}
        onClose={() => setIsSettleModalOpen(false)}
        selectedDrivers={selectedDrivers}
        onConfirm={onSettleBatch}
        isSubmitting={isSettling}
      />

      {/* Filter Drawer */}
      <DriverSettlementFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filterValues}
        onApply={(newFilters) => setFilterValues(newFilters)}
        onReset={() =>
          setFilterValues({
            status: 'ALL',
            month: '',
            pendingAmountFilter: 'ALL',
            tripsFilter: 'ALL',
          })
        }
      />
    </div>
  )
}
