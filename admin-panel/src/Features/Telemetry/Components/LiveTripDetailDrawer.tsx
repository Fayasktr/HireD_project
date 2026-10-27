import {
  X,
  MapPin,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Radio,
  Truck,
  Phone,
  Calendar,
  Navigation,
} from 'lucide-react'
import { Button } from '@/Components/Ui'
import type { LiveTrip } from '../Types'

interface LiveTripDetailDrawerProps {
  trip: LiveTrip | null
  isOpen: boolean
  onClose: () => void
}

export function LiveTripDetailDrawer({
  trip,
  isOpen,
  onClose,
}: LiveTripDetailDrawerProps) {
  if (!isOpen || !trip) return null

  const { telemetry, driver, concern, origin, destination } = trip
  const isCritical = telemetry.delaySeverity === 'CRITICAL'
  const isDelayed = telemetry.delaySeverity === 'DELAYED'
  const isOnTime = telemetry.delaySeverity === 'ON_TIME'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end"
    >
      <div className="w-full max-w-xl bg-surface h-full shadow-2xl border-l border-border flex flex-col justify-between animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-6 border-b border-border flex items-start justify-between bg-surface-muted/30">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
                <Radio className="w-4 h-4 animate-pulse" />
              </span>
              <h2 id="drawer-title" className="text-base font-bold text-text">
                Live Telemetry: {trip.code}
              </h2>
            </div>
            <p className="text-xs text-text-muted mt-1">
              Order: <span className="font-semibold text-text">{trip.orderCode}</span> •{' '}
              {trip.company}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Emergency Distress Concern Banner */}
          {concern?.hasConcern && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-900 space-y-2 animate-pulse"
            >
              <div className="flex items-center gap-2 font-bold text-sm text-red-700">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <span>Distress Incident Alert: {concern.reason}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-mono ml-auto">
                  {concern.status}
                </span>
              </div>
              <p className="text-xs text-red-800 font-medium">{concern.description}</p>
              <div className="text-[10px] text-red-600 flex items-center gap-1 pt-1 border-t border-red-500/20">
                <Clock className="w-3 h-3" />
                <span>Reported at: {new Date(concern.raisedAt).toLocaleString()}</span>
              </div>
            </div>
          )}

          {/* Status & ETA Overview Card */}
          <div className="p-4 rounded-2xl bg-page border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Transit Telemetry Status
              </span>
              <div>
                {isOnTime && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                    <Clock className="w-3.5 h-3.5" />
                    <span>On Time</span>
                  </span>
                )}
                {isDelayed && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Delayed (+{telemetry.delayMinutes}m)</span>
                  </span>
                )}
                {isCritical && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Critical (+{telemetry.delayMinutes}m)</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
              <div>
                <p className="text-xs text-text-muted">Remaining ETA</p>
                <p className="text-lg font-bold text-text mt-0.5">
                  {telemetry.etaMinutes} min
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Distance</p>
                <p className="text-lg font-bold text-text mt-0.5">
                  {telemetry.distanceKm} km
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Elapsed Time</p>
                <p className="text-lg font-bold text-text mt-0.5">
                  {telemetry.elapsedMinutes} min
                </p>
              </div>
            </div>
          </div>

          {/* GPS Coordinates Cascade & Route Waypoints */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-primary" />
              <span>Route Waypoints & GPS Coordinates Cascade</span>
            </h3>

            <div className="space-y-2">
              {/* Origin */}
              <div className="p-3.5 rounded-xl bg-page border border-border flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-text">Origin Pickup Location</p>
                  <p className="text-xs text-text-muted mt-0.5">{origin.address}</p>
                  <p className="text-[10px] font-mono text-emerald-600 mt-1">
                    GPS: {origin.latitude.toFixed(6)}, {origin.longitude.toFixed(6)}
                  </p>
                </div>
              </div>

              {/* Latest Telemetry Coordinate */}
              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
                  <Radio className="w-4 h-4 animate-pulse" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-primary">Last Reported GPS Telemetry</p>
                    <span className="text-[10px] text-text-muted font-mono">
                      {new Date(telemetry.lastReportedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    Live GPS ping confirmed by driver device
                  </p>
                  <p className="text-[10px] font-mono text-primary font-semibold mt-1">
                    GPS: {telemetry.lastKnownLatitude.toFixed(6)},{' '}
                    {telemetry.lastKnownLongitude.toFixed(6)}
                  </p>
                </div>
              </div>

              {/* Destination */}
              <div className="p-3.5 rounded-xl bg-page border border-border flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-text">Destination Delivery Dropoff</p>
                  <p className="text-xs text-text-muted mt-0.5">{destination.address}</p>
                  <p className="text-[10px] font-mono text-rose-600 mt-1">
                    GPS: {destination.latitude.toFixed(6)}, {destination.longitude.toFixed(6)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Driver & Vehicle Card */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-primary" />
              <span>Assigned Driver & Vehicle Dossier</span>
            </h3>

            <div className="p-4 rounded-2xl bg-page border border-border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-text">{driver.fullName}</p>
                  <p className="text-[11px] text-text-muted">
                    Code: {driver.driverCode} • District: {driver.district}
                  </p>
                </div>
                <a
                  href={`tel:${driver.phone}`}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline px-2.5 py-1 rounded-xl bg-primary/10"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{driver.phone}</span>
                </a>
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                <div>
                  <span className="text-text-muted">Vehicle Registration:</span>
                  <span className="ml-1.5 font-mono font-bold text-text px-1.5 py-0.5 bg-surface border border-border rounded">
                    {driver.vehicleNumber}
                  </span>
                </div>
                <div>
                  <span className="text-text-muted">Model:</span>
                  <span className="ml-1.5 font-semibold text-text">
                    {driver.vehicleModel || driver.vehicleType}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Timestamp Milestones */}
          <div className="p-4 rounded-2xl bg-page border border-border space-y-2 text-xs">
            <h4 className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span>Schedule Timeline</span>
            </h4>
            <div className="flex justify-between text-text-muted">
              <span>Scheduled Pickup:</span>
              <span className="font-mono text-text">
                {new Date(telemetry.scheduledAt).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Actual Departure:</span>
              <span className="font-mono text-text">
                {new Date(telemetry.startedAt).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Expected Delivery:</span>
              <span className="font-mono text-text">
                {new Date(telemetry.expectedCompletionAt).toLocaleString()}
              </span>
            </div>
            {trip.notes && (
              <div className="pt-2 border-t border-border mt-2">
                <span className="text-text-muted">Notes: </span>
                <span className="text-text font-medium">{trip.notes}</span>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-border bg-surface-muted/30 flex items-center justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close Inspection
          </Button>
        </div>
      </div>
    </div>
  )
}
