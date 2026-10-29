import { useState } from 'react'
import { Search, Filter, RefreshCw, X } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import {
  LiveTelemetryFilterDrawer,
  type LiveTelemetryFilterValues,
} from './LiveTelemetryFilterDrawer'
import type { DelayStatusFilter } from '../Types'

interface LiveTelemetryFiltersProps {
  search: string
  onSearchChange: (val: string) => void
  delayStatus: DelayStatusFilter
  onDelayStatusChange: (val: DelayStatusFilter) => void
  vehicleType: string
  onVehicleTypeChange: (val: string) => void
  hasConcern?: boolean | undefined
  onHasConcernToggle?: () => void
  district: string
  onDistrictChange: (val: string) => void
  onRefresh?: () => void
  isFetching?: boolean
}

export function LiveTelemetryFilters({
  search,
  onSearchChange,
  delayStatus,
  onDelayStatusChange,
  vehicleType,
  onVehicleTypeChange,
  hasConcern,
  onHasConcernToggle,
  district,
  onDistrictChange,
  onRefresh,
  isFetching,
}: LiveTelemetryFiltersProps) {
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false)

  const activeFiltersCount =
    (delayStatus !== 'ALL' ? 1 : 0) +
    (vehicleType !== 'ALL' ? 1 : 0) +
    (district.trim() ? 1 : 0) +
    (hasConcern !== undefined ? 1 : 0)

  const handleResetAll = () => {
    onDelayStatusChange('ALL')
    onVehicleTypeChange('ALL')
    onDistrictChange('')
    if (hasConcern !== undefined && onHasConcernToggle) {
      onHasConcernToggle()
    }
  }

  const handleApplyDrawerFilters = (newFilters: LiveTelemetryFilterValues) => {
    onDelayStatusChange(newFilters.delayStatus)
    onVehicleTypeChange(newFilters.vehicleType)
    onDistrictChange(newFilters.district)
    if (newFilters.hasConcern !== hasConcern && onHasConcernToggle) {
      onHasConcernToggle()
    }
  }

  return (
    <div className="bg-surface p-3 sm:p-4 rounded-2xl border border-border shadow-xs space-y-3">
      {/* Aligned Single Row: Search Bar + Filter Icon Button + Refresh Option */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search trip code, driver, phone, plate, or client..."
            className="w-full pl-8 sm:pl-9 pr-3 sm:pr-4 py-2 text-xs bg-page border border-border rounded-xl text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all min-w-0"
          />
        </div>

        {/* Filter Drawer Trigger Button */}
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsFilterDrawerOpen(true)}
          className="relative flex items-center gap-1.5 sm:gap-2 text-xs font-semibold cursor-pointer h-9 px-2.5 sm:px-3.5 rounded-xl border-border hover:bg-page shrink-0"
          aria-label="Filters"
        >
          <Filter className="w-3.5 h-3.5 text-text-muted" />
          <span>Filters</span>
          {activeFiltersCount > 0 && (
            <span className="flex items-center justify-center min-w-[20px] h-5 px-1 bg-primary text-white text-[10px] rounded-full font-bold">
              {activeFiltersCount}
            </span>
          )}
        </Button>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isFetching}
          className="flex items-center justify-center h-9 w-9 rounded-xl border border-border bg-surface hover:bg-page active:bg-surface-muted transition-colors cursor-pointer shrink-0 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Refresh telemetry data"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 text-text-muted hover:text-text transition-colors ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Active Filter Badges */}
      {activeFiltersCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border text-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Active Filters:
          </span>

          {delayStatus !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium text-xs border border-primary/20">
              <span>Status: {delayStatus}</span>
              <button
                type="button"
                onClick={() => onDelayStatusChange('ALL')}
                className="hover:text-primary-dark cursor-pointer"
                aria-label="Remove delay status filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {vehicleType !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium text-xs border border-primary/20">
              <span>Vehicle: {vehicleType}</span>
              <button
                type="button"
                onClick={() => onVehicleTypeChange('ALL')}
                className="hover:text-primary-dark cursor-pointer"
                aria-label="Remove vehicle category filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {district && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium text-xs border border-primary/20">
              <span>District: {district}</span>
              <button
                type="button"
                onClick={() => onDistrictChange('')}
                className="hover:text-primary-dark cursor-pointer"
                aria-label="Remove district filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {hasConcern && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 font-medium text-xs border border-rose-500/20">
              <span>Active Concerns Only</span>
              <button
                type="button"
                onClick={() => onHasConcernToggle?.()}
                className="hover:text-rose-700 cursor-pointer"
                aria-label="Remove concern filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={handleResetAll}
            className="text-[11px] text-text-muted hover:text-text underline cursor-pointer ml-1 font-medium"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Slide-over Filter Drawer */}
      <LiveTelemetryFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={{
          delayStatus,
          vehicleType,
          district,
          hasConcern,
        }}
        onApply={handleApplyDrawerFilters}
        onReset={handleResetAll}
      />
    </div>
  )
}
