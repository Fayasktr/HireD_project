import { Clock, Navigation } from 'lucide-react'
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
      <div className="py-16 text-center text-text-muted text-sm">
        Auditing driver duty shifts and productivity metrics...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
        No staff productivity data found.
      </div>
    )
  }

  const { summary, items } = data

  return (
    <div className="space-y-6">
      {/* Productivity KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Drivers Audited</span>
          <span className="text-2xl font-bold text-text tracking-tight">
            {summary.totalDriversCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Active haulers on duty</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Logged Duty Hours</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center gap-1">
            <Clock className="w-4 h-4 text-text-muted" />
            {summary.totalLoggedDutyHours} hrs
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Across recorded shift logs</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Total Distance Hauled</span>
          <span className="text-2xl font-bold text-primary tracking-tight flex items-center gap-1">
            <Navigation className="w-4 h-4 text-primary/70" />
            {summary.totalKmDriven.toLocaleString('en-IN')} km
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Cumulative fleet travel</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Trip Success Rate</span>
          <span className="text-2xl font-bold text-emerald-600 tracking-tight">
            {summary.averageSuccessRate}%
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Completion without cancellation</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">On-Time Arrival Rate</span>
          <span className="text-2xl font-bold text-blue-600 tracking-tight">
            {summary.averageOnTimeRate}%
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">SLA punctuality threshold</p>
        </div>
      </div>

      {/* Driver Productivity Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-text">Driver Shift Work & Fleet Mileage Ledger</span>
          <div className="flex items-center gap-2">
            <span className="text-text-muted">Filter Vehicle Category:</span>
            <input
              type="text"
              placeholder="e.g. Sedan, SUV, Van..."
              value={vehicleFilter}
              onChange={(e) => onVehicleFilterChange(e.target.value)}
              className="w-48 py-1 px-2.5 bg-page border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/50 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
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
                  <td colSpan={9} className="text-center py-12 text-text-muted">
                    No drivers match the vehicle category filter.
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
                      <span className="font-bold text-text block">{item.driverName}</span>
                      <span className="font-mono text-[10px] text-text-muted block">{item.driverCode}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-page border border-border text-text">
                        {item.vehicleType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-text">
                      {item.totalDutyHours}h
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">
                      {item.tripsExecuted}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-rose-600">
                      {item.tripsCancelled}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-text">
                      {item.totalKmDriven} km
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">
                      {item.successRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-blue-600">
                      {item.onTimeRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-muted">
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
