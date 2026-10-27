import {
  MapPin,
  Truck,
  Phone,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Eye,
} from 'lucide-react'
import { Button } from '@/Components/Ui'
import type { LiveTrip, LiveTripsPagination } from '../Types'

interface LiveTelemetryTableProps {
  trips: LiveTrip[]
  pagination?: LiveTripsPagination
  onPageChange: (newPage: number) => void
  onInspectTrip: (trip: LiveTrip) => void
  isLoading?: boolean
}

export function LiveTelemetryTable({
  trips,
  pagination,
  onPageChange,
  onInspectTrip,
  isLoading,
}: LiveTelemetryTableProps) {
  if (isLoading) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center shadow-xs">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-text-muted">Loading live en-route fleet telemetry...</p>
      </div>
    )
  }

  if (!trips || trips.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center shadow-xs">
        <Truck className="w-10 h-10 text-text-muted mx-auto mb-3 opacity-40" />
        <p className="text-sm font-semibold text-text">No active en-route hauls matching criteria</p>
        <p className="text-xs text-text-muted mt-1">
          Try clearing your filters or search terms to inspect active fleet shipments.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-muted/40 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              <th className="py-3 px-4">Trip & Client</th>
              <th className="py-3 px-4">Route & Direction</th>
              <th className="py-3 px-4">Driver & Vehicle</th>
              <th className="py-3 px-4">Transit Status</th>
              <th className="py-3 px-4">Remaining ETA</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {trips.map((trip) => {
              const telemetry = trip.telemetry
              const driver = trip.driver
              const concern = trip.concern
              const origin = trip.origin
              const destination = trip.destination

              const isCritical = telemetry.delaySeverity === 'CRITICAL'
              const isDelayed = telemetry.delaySeverity === 'DELAYED'
              const isOnTime = telemetry.delaySeverity === 'ON_TIME' || (!isCritical && !isDelayed)

              const companyDisplay =
                typeof trip.company === 'string'
                  ? trip.company
                  : 'Corporate Client'

              const pickupAddr = origin.address || 'Origin Depot'
              const dropAddr = destination.address || 'Destination Hub'
              const routeLabel =
                trip.routeShortLabel ||
                `${pickupAddr.split(',')[0]} → ${dropAddr.split(',')[0]}`

              const driverName = driver.fullName || 'Assigned Driver'
              const driverPhone = driver.phone || 'N/A'
              const driverDistrict = driver.district || 'N/A'
              const vehicleNumber = driver.vehicleNumber || 'N/A'
              const vehicleType = driver.vehicleType || trip.vehicleNeeded || 'N/A'

              return (
                <tr
                  key={trip.id || trip.code}
                  className="hover:bg-page/60 transition-colors group"
                >
                  {/* Trip Code & Client */}
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-bold text-text flex items-center gap-1.5">
                      <span>{trip.code}</span>
                    </div>
                    <p className="text-[11px] text-text-muted">{trip.orderCode}</p>
                    <p className="text-xs font-semibold text-primary mt-1 line-clamp-1">
                      {companyDisplay}
                    </p>
                  </td>

                  {/* Route & Direction */}
                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <p className="font-semibold text-text truncate">{routeLabel}</p>
                    <div className="flex items-start gap-1 text-[11px] text-text-muted mt-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="truncate">{pickupAddr}</span>
                    </div>
                    <div className="flex items-start gap-1 text-[11px] text-text-muted mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span className="truncate">{dropAddr}</span>
                    </div>
                  </td>

                  {/* Driver & Vehicle */}
                  <td className="py-3.5 px-4 align-top">
                    <p className="font-semibold text-text">{driverName}</p>
                    <div className="flex items-center gap-1 text-[11px] text-text-muted mt-0.5">
                      <Phone className="w-3 h-3 text-gray-400" />
                      <span>{driverPhone}</span>
                      <span className="text-gray-300">•</span>
                      <span>{driverDistrict}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-mono text-text-muted mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-page border border-border uppercase">
                        {vehicleNumber}
                      </span>
                      <span className="text-text-muted text-[10px]">
                        {vehicleType}
                      </span>
                    </div>
                  </td>

                  {/* Transit Status & Distress Alerts */}
                  <td className="py-3.5 px-4 align-top">
                    <div className="flex flex-col gap-1.5 items-start">
                      {isOnTime && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          <Clock className="w-3 h-3" />
                          <span>On Time</span>
                        </span>
                      )}

                      {isDelayed && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Delayed (+{telemetry.delayMinutes ?? 0}m)</span>
                        </span>
                      )}

                      {isCritical && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20 animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Critical Delay (+{telemetry.delayMinutes ?? 0}m)</span>
                        </span>
                      )}

                      {concern?.hasConcern && (
                        <span
                          role="alert"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white shadow-xs"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          <span>Distress Alert: {concern.reason}</span>
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Remaining ETA */}
                  <td className="py-3.5 px-4 align-top">
                    <p className="font-bold text-text">
                      {telemetry.etaMinutes ?? 0} min remaining
                    </p>
                    <p className="text-[11px] text-text-muted mt-0.5">
                      Distance: {telemetry.distanceKm ?? 0} km
                    </p>
                    <p className="text-[10px] text-text-muted mt-1">
                      Elapsed: {telemetry.elapsedMinutes ?? 0}m
                    </p>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 align-top text-right">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => onInspectTrip(trip)}
                      className="text-xs py-1.5 px-3 flex items-center gap-1 ml-auto"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-surface-muted/20 text-xs">
          <p className="text-text-muted">
            Showing Page <span className="font-semibold text-text">{pagination.page}</span> of{' '}
            <span className="font-semibold text-text">{pagination.totalPages}</span> ({pagination.total} hauls)
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!pagination.hasPreviousPage}
              onClick={() => onPageChange(pagination.page - 1)}
              className="py-1 px-2.5 text-xs"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!pagination.hasNextPage}
              onClick={() => onPageChange(pagination.page + 1)}
              className="py-1 px-2.5 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
