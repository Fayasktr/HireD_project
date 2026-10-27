import { Search, ShieldAlert, Filter, RotateCw } from 'lucide-react'
import { Button } from '@/Components/Ui'
import type { DelayStatusFilter } from '../Types'

interface LiveTelemetryFiltersProps {
  search: string
  onSearchChange: (val: string) => void
  delayStatus: DelayStatusFilter
  onDelayStatusChange: (val: DelayStatusFilter) => void
  vehicleType: string
  onVehicleTypeChange: (val: string) => void
  hasConcern: boolean | undefined
  onHasConcernToggle: () => void
  district: string
  onDistrictChange: (val: string) => void
  onRefresh: () => void
  isFetching?: boolean
}

const DELAY_TABS: Array<{ id: DelayStatusFilter; label: string }> = [
  { id: 'ALL', label: 'All Shipments' },
  { id: 'ON_TIME', label: 'On Time' },
  { id: 'DELAYED', label: 'Delayed' },
  { id: 'CRITICAL', label: 'Critical Delay' },
]

const VEHICLE_OPTIONS = [
  { value: 'ALL', label: 'All Vehicle Types' },
  { value: 'car', label: 'Car' },
  { value: 'pickup', label: 'Pickup' },
  { value: 'van', label: 'Van' },
  { value: 'traveller', label: 'Traveller' },
]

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
  return (
    <div className="space-y-3 bg-surface p-4 rounded-2xl border border-border shadow-xs">
      {/* Top Row: Search, Concern Toggle, Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search trip code, driver, phone, plate, or client..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-page border border-border rounded-xl text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onHasConcernToggle}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              hasConcern
                ? 'bg-red-500 text-white border-red-600 shadow-xs'
                : 'bg-page text-text-muted border-border hover:text-red-600 hover:bg-red-50'
            }`}
          >
            <ShieldAlert className={`w-3.5 h-3.5 ${hasConcern ? 'animate-bounce' : ''}`} />
            <span>Emergency Distress Only</span>
          </button>

          <Button
            type="button"
            variant="secondary"
            onClick={onRefresh}
            disabled={isFetching}
            className="flex items-center gap-1.5 text-xs py-2 px-3"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Bottom Row: Delay Severity Tabs & Vehicle Dropdown */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-border">
        {/* Delay Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {DELAY_TABS.map((tab) => {
            const active = delayStatus === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onDelayStatusChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-muted hover:text-text hover:bg-page'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Vehicle & District Selectors */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <Filter className="w-3.5 h-3.5" />
            <span>Category:</span>
          </div>
          <select
            value={vehicleType}
            onChange={(e) => onVehicleTypeChange(e.target.value)}
            className="text-xs bg-page border border-border rounded-xl px-2.5 py-1.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {VEHICLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
            placeholder="District filter..."
            className="text-xs bg-page border border-border rounded-xl px-2.5 py-1.5 text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 w-32"
          />
        </div>
      </div>
    </div>
  )
}
