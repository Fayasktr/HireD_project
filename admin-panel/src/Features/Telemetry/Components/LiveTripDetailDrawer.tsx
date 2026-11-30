import { useState } from 'react'
import {
  X,
  MapPin,
  Clock,
  AlertTriangle,
  Radio,
  Truck,
  Phone,
  Calendar,
  Navigation,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/Components/Ui'
import { formatDelayTime } from '@/Lib/Utils'
import { toast } from '@/Store/UseToastStore'
import { useCloseTripWithoutOtp } from '../Hooks/UseTelemetryQueries'
import { CloseTripWithoutOtpModal } from './CloseTripWithoutOtpModal'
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
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false)

  const closeTripMutation = useCloseTripWithoutOtp()

  if (!isOpen || !trip) return null

  const companyDisplay =
    typeof trip.company === 'string'
      ? trip.company
      : 'Corporate Client'

  const telemetry = trip.telemetry
  const driver = trip.driver
  const origin = trip.origin
  const destination = trip.destination

  const isOnTime = telemetry.delaySeverity === 'ON_TIME'
  const isDelayed = telemetry.delaySeverity === 'DELAYED'
  const isCritical = telemetry.delaySeverity === 'CRITICAL'

  const handleCloseTripWithoutOtp = async (reason: string) => {
    if (!trip) return
    try {
      await closeTripMutation.mutateAsync({
        tripId: trip.id,
        reason,
      })
      toast.success(`Trip ${trip.code} completed and closed without OTP.`)
      setIsCloseModalOpen(false)
      onClose()
    } catch {
      toast.error('Could not close trip. Please try again.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        className="w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] bg-surface border-l border-border h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-6 border-b border-border flex items-start justify-between gap-4 bg-surface-muted/30">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-text">
                Live Telemetry: {trip.code}
              </h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase tracking-wide">
                Live En Route
              </span>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Client: <span className="font-semibold text-text">{companyDisplay}</span>
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              Order: <span className="font-mono font-medium text-text">{trip.orderCode}</span> • Route: {trip.routeShortLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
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
                    <span>Delayed (+{formatDelayTime(telemetry.delayMinutes)})</span>
                  </span>
                )}
                {isCritical && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Critical (+{formatDelayTime(telemetry.delayMinutes)})</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-border text-center">
              <div>
                <p className="text-[10px] text-text-muted font-medium">ETA Remaining</p>
                <p className="text-sm font-bold text-text mt-0.5">
                  {telemetry.etaMinutes ?? 0} mins
                </p>
              </div>
              <div>
                <p className="text-[10px] text-text-muted font-medium">Elapsed Time</p>
                <p className="text-sm font-bold text-text mt-0.5">
                  {telemetry.elapsedMinutes ?? 0} mins
                </p>
              </div>
              <div>
                <p className="text-[10px] text-text-muted font-medium">Route Distance</p>
                <p className="text-sm font-bold text-text mt-0.5">
                  {telemetry.distanceKm ?? 0} km
                </p>
              </div>
            </div>
          </div>

          {/* GPS Waypoints & Live Coordinates Cascade */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-primary" />
              <span>Route Waypoints & GPS Coordinates Cascade</span>
            </h3>

            <div className="space-y-2.5">
              {/* Origin */}
              <div className="p-3.5 rounded-xl bg-page border border-border flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-text">Origin Pickup Terminal</p>
                  <p className="text-xs text-text-muted mt-0.5">{origin.address || 'Origin Depot'}</p>
                  <p className="text-[10px] font-mono text-emerald-600 mt-1">
                    GPS: {(Number(origin.latitude) || 0).toFixed(6)}, {(Number(origin.longitude) || 0).toFixed(6)}
                  </p>
                </div>
              </div>

              {/* Current Live GPS ping */}
              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
                  <Radio className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-primary">Last Reported GPS Telemetry</p>
                    <span className="text-[10px] text-text-muted font-mono">
                      {telemetry.lastReportedAt ? new Date(telemetry.lastReportedAt).toLocaleTimeString('en-IN', { hour12: true }) : 'N/A'}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    Live GPS ping confirmed by driver device
                  </p>
                  <p className="text-[10px] font-mono text-primary font-semibold mt-1">
                    GPS: {(Number(telemetry.lastKnownLatitude) || 0).toFixed(6)},{' '}
                    {(Number(telemetry.lastKnownLongitude) || 0).toFixed(6)}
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
                  <p className="text-xs text-text-muted mt-0.5">{destination.address || 'Destination Hub'}</p>
                  <p className="text-[10px] font-mono text-rose-600 mt-1">
                    GPS: {(Number(destination.latitude) || 0).toFixed(6)}, {(Number(destination.longitude) || 0).toFixed(6)}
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
                  <p className="text-sm font-bold text-text">{driver.fullName || 'Assigned Driver'}</p>
                  <p className="text-[11px] text-text-muted">
                    Code: {driver.driverCode || 'N/A'} • District: {driver.district || 'Ernakulam'}
                  </p>
                </div>
                <a
                  href={`tel:${driver.phone || ''}`}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline px-2.5 py-1 rounded-xl bg-primary/10"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{driver.phone || 'N/A'}</span>
                </a>
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                <div>
                  <span className="text-text-muted">Vehicle Registration:</span>
                  <span className="ml-1.5 font-mono font-bold text-text px-1.5 py-0.5 bg-surface border border-border rounded">
                    {driver.vehicleNumber || 'KL-07-XX-0000'}
                  </span>
                </div>
                <div>
                  <span className="text-text-muted">Model:</span>
                  <span className="ml-1.5 font-semibold text-text">
                    {driver.vehicleModel || driver.vehicleType || 'Vehicle'}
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
                {telemetry.scheduledAt ? new Date(telemetry.scheduledAt).toLocaleString('en-IN', { hour12: true }) : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Actual Departure:</span>
              <span className="font-mono text-text">
                {telemetry.startedAt ? new Date(telemetry.startedAt).toLocaleString('en-IN', { hour12: true }) : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Expected Delivery:</span>
              <span className="font-mono text-text">
                {telemetry.expectedCompletionAt ? new Date(telemetry.expectedCompletionAt).toLocaleString('en-IN', { hour12: true }) : 'N/A'}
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
        <div className="p-4 border-t border-border bg-surface-muted/30 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="danger"
            onClick={() => setIsCloseModalOpen(true)}
            disabled={closeTripMutation.isPending}
            className="flex items-center gap-1.5 text-xs font-semibold rounded-xl h-9 px-3.5 shadow-2xs cursor-pointer disabled:opacity-50"
            aria-label="Close trip without OTP"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Close Trip without OTP</span>
          </Button>

          <Button type="button" variant="secondary" onClick={onClose} className="h-9 px-3.5 text-xs">
            Close Inspection
          </Button>
        </div>
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        {/* Close Trip Without OTP Modal */}
        <CloseTripWithoutOtpModal
          trip={trip}
          isOpen={isCloseModalOpen}
          onClose={() => setIsCloseModalOpen(false)}
          onConfirm={handleCloseTripWithoutOtp}
          isSubmitting={closeTripMutation.isPending}
        />
      </div>
    </div>
  )
}
