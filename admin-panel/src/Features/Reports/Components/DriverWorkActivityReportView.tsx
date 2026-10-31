import { Clock, Navigation, Search, User, Car } from 'lucide-react'
import type { DriverWorkActivityReportResponse } from '../Types'

interface DriverWorkActivityReportViewProps {
  data?: DriverWorkActivityReportResponse
  isLoading?: boolean
  vehicleFilter: string
  onVehicleFilterChange: (cat: string) => void
}

export function DriverWorkActivityReportView({
  data,
  isLoading,
  vehicleFilter,
  onVehicleFilterChange,
}: DriverWorkActivityReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Auditing driver duty shifts and productivity metrics...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No staff productivity data found.
      </div>
    )
  }

  const { summary, items } = data

  return (
    <div className="space-y-6">
      {/* Productivity KPI Summary Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Drivers Audited</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight">
            {summary.totalDriversCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Active haulers on duty</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Logged Duty Hours</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <span>{summary.totalLoggedDutyHours} hrs</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Across recorded shift logs</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Total Distance Hauled</span>
          <span className="text-lg sm:text-xl font-bold text-primary tracking-tight flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-primary/70 shrink-0" />
            <span className="truncate">{summary.totalKmDriven.toLocaleString('en-IN')} km</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Cumulative fleet travel</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Trip Success Rate</span>
          <span className="text-lg sm:text-xl font-bold text-emerald-600 tracking-tight">
            {summary.averageSuccessRate}%
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Completion without cancellation</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">On-Time Arrival Rate</span>
          <span className="text-lg sm:text-xl font-bold text-blue-600 tracking-tight">
            {summary.averageOnTimeRate}%
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">SLA punctuality threshold</p>
        </div>
      </div>

      {/* Driver Productivity Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs bg-surface">
          <div>
            <span className="font-bold text-text text-sm">Driver Shift Work & Fleet Mileage Ledger</span>
            <p className="text-xs text-text-muted mt-0.5">Duty shift auditing, mileage logs, and individual fulfillment rates</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-text-muted font-medium">Filter Vehicle Category:</span>
            <div className="flex items-center bg-page border border-border px-3 py-1.5 rounded-xl shadow-2xs">
              <Search className="w-3.5 h-3.5 text-text-muted mr-2" />
              <input
                type="text"
                placeholder="e.g. Sedan, SUV, Van..."
                value={vehicleFilter}
                onChange={(e) => onVehicleFilterChange(e.target.value)}
                className="w-44 bg-transparent text-xs text-text font-semibold focus:outline-none placeholder:text-text-muted/60"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/70 text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Driver Code & Name</th>
                <th className="py-3 px-4">Vehicle Category</th>
                <th className="py-3 px-4 text-center">Duty Hours</th>
                <th className="py-3 px-4 text-center">Executed Trips</th>
                <th className="py-3 px-4 text-center">Cancelled</th>
                <th className="py-3 px-4 text-right">Distance Hauled</th>
                <th className="py-3 px-4 text-right">Success Rate</th>
                <th className="py-3 px-4 text-right">On-Time Arrival</th>
                <th className="py-3 px-4 text-right">Avg Trip Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-16 text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <Car className="w-8 h-8 text-text-muted/40 mb-2" />
                      <p className="font-semibold text-text">No drivers match the vehicle filter</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Try clearing or modifying your vehicle category query.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.driverId}
                    data-testid={`driver-work-row-${item.driverId}`}
                    className="hover:bg-page/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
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
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-page border border-border text-text">
                        <Car className="w-3 h-3 text-text-muted" />
                        <span>{item.vehicleType}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-text text-xs">
                      {item.totalDutyHours}h
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-emerald-500/10 text-emerald-600">
                        {item.tripsExecuted}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md font-bold text-xs bg-rose-500/10 text-rose-600">
                        {item.tripsCancelled}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-text text-xs">
                      {item.totalKmDriven} km
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <span className="font-mono font-bold text-emerald-600 text-xs">
                          {item.successRate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <span className="font-mono font-bold text-blue-600 text-xs">
                          {item.onTimeRate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-muted text-xs">
                      {item.averageTripDurationMinutes}m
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
