import {
  MapPin,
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
        <Clock className="w-10 h-10 text-text-muted mx-auto mb-3 opacity-40" />
        <p className="text-sm font-semibold text-text">No delayed trips found</p>
        <p className="text-xs text-text-muted mt-1">
          Trips delayed or unstarted past 1 hour of scheduled start time will appear here.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3" data-testid="live-telemetry-cards">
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
          <div
            key={trip.id || trip.code}
            data-testid={`live-trip-card-${trip.id || trip.code}`}
            onClick={() => onInspectTrip(trip)}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-xs rounded-2xl p-3.5 sm:p-4 transition-all cursor-pointer flex flex-col gap-3 group"
          >
            {/* Top Row: Trip & Client Identifiers + Badges + Inspect Action */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Trip Code, Order Code, and Corporate Client */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0 order-1">
                <span className="font-mono text-xs font-bold text-text bg-page border border-border px-2 py-0.5 rounded-md group-hover:text-primary transition-colors shrink-0">
                  {trip.code}
                </span>
                {trip.orderCode && (
                  <span className="font-mono text-[11px] text-text-muted shrink-0">
                    {trip.orderCode}
                  </span>
                )}
                <span className="text-gray-300 hidden sm:inline">•</span>
                <span className="text-xs font-semibold text-primary truncate max-w-[150px] sm:max-w-[240px]">
                  {companyDisplay}
                </span>
              </div>

              {/* Inspect Action: Order 2 on mobile (sits top-right next to identifiers), Order 3 on desktop */}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onInspectTrip(trip)
                }}
                className="order-2 sm:order-3 text-xs h-7 sm:h-7.5 px-2.5 sm:px-3 flex items-center gap-1.5 hover:bg-primary/10 hover:text-primary hover:border-primary/30 shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Inspect</span>
              </Button>

              {/* Status Badges: Order 3 on mobile (full width row below header), Order 2 on desktop */}
              {(concern?.hasConcern || isOnTime || isDelayed || isCritical) && (
                <div className="order-3 sm:order-2 flex items-center gap-1.5 sm:gap-2 flex-wrap w-full sm:w-auto">
                  {concern?.hasConcern && (
                    <span
                      role="alert"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white shadow-2xs max-w-full"
                    >
                      <ShieldAlert className="w-3 h-3 shrink-0" />
                      <span className="truncate">Distress Alert: {concern.reason}</span>
                    </span>
                  )}

                  {isOnTime && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>On Time</span>
                    </span>
                  )}

                  {isDelayed && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>Delayed (+{telemetry.delayMinutes ?? 0}m)</span>
                    </span>
                  )}

                  {isCritical && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>Critical Delay (+{telemetry.delayMinutes ?? 0}m)</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Structured Content Grid: Route (Col 1-5), Driver & Vehicle (Col 6-9), ETA & Progress (Col 10-12) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center pt-2.5 border-t border-border/60">
              {/* Route & Direction Details */}
              <div className="md:col-span-5 min-w-0 space-y-1">
                <p className="font-semibold text-xs text-text truncate group-hover:text-primary transition-colors flex items-center gap-1">
                  <span>{routeLabel}</span>
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-text-muted truncate">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{pickupAddr}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-text-muted truncate">
                  <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span className="truncate">{dropAddr}</span>
                </div>
              </div>

              {/* Driver & Vehicle Dossier */}
              <div className="md:col-span-4 min-w-0 space-y-1">
                <p className="font-semibold text-xs text-text truncate">
                  {driverName}
                </p>
                <div className="flex items-center gap-1 text-[11px] text-text-muted truncate">
                  <Phone className="w-3 h-3 text-text-muted shrink-0" />
                  <span className="font-mono">{driverPhone}</span>
                  <span className="text-gray-300">•</span>
                  <span className="truncate">{driverDistrict}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                  <span className="px-1.5 py-0.5 rounded font-mono font-semibold text-[10px] bg-page border border-border uppercase text-text">
                    {vehicleNumber}
                  </span>
                  <span className="text-text-muted text-[11px] truncate">
                    {vehicleType}
                  </span>
                </div>
              </div>

              {/* Remaining ETA, Distance & Transit Stats */}
              <div className="md:col-span-3 flex flex-row md:flex-col items-start md:items-end justify-between md:justify-center gap-1 min-w-0 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-text">
                  <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>{telemetry.etaMinutes ?? 0} min remaining</span>
                </div>
                <div className="flex items-center md:justify-end gap-2 text-[11px] text-text-muted">
                  <span>Distance: {telemetry.distanceKm ?? 0} km</span>
                  <span className="text-gray-300 hidden md:inline">•</span>
                  <span>Elapsed: {telemetry.elapsedMinutes ?? 0}m</span>
                </div>
              </div>
            </div>
          </div>
        )
      })}

      {/* Pagination Footer */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 rounded-2xl border border-border bg-surface text-xs shadow-2xs">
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
