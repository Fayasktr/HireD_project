import { useState, useMemo } from 'react'
import { Search, DollarSign } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { SettleBatchModal } from './SettleBatchModal'
import type { DriverSettlementItem, DriverSettlementStatus } from '../Types'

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
  const [statusFilter, setStatusFilter] = useState<'ALL' | DriverSettlementStatus>('PENDING')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false)

  // Filter settlements
  const filteredSettlements = useMemo(() => {
    return settlements.filter((item) => {
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter
      const q = search.toLowerCase().trim()
      const matchesSearch =
        !q ||
        item.driverName.toLowerCase().includes(q) ||
        item.driverCode.toLowerCase().includes(q) ||
        item.phone.includes(q) ||
        item.vehicleType.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [settlements, statusFilter, search])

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

        {/* Status Filters */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['ALL', 'PENDING', 'SETTLED', 'HELD'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                statusFilter === st
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-surface-muted text-foreground-muted hover:text-foreground'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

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
                <th className="p-4">Vehicle Category</th>
                <th className="p-4">Eligible Trips</th>
                <th className="p-4">Pending Settlement</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-foreground-muted">
                    Loading driver settlement records...
                  </td>
                </tr>
              ) : filteredSettlements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-foreground-muted">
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
                        <span className="text-xs font-medium px-2 py-1 bg-surface-muted rounded-md text-foreground">
                          {item.vehicleType}
                        </span>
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
    </div>
  )
}
