import { useState } from 'react'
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
  Check,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/Components/Ui'
import { formatDelayTime } from '@/Lib/Utils'
import { toast } from '@/Store/UseToastStore'
import {
  useApproveConcern,
  useRejectConcern,
  useCloseTripWithoutOtp,
} from '../Hooks/UseTelemetryQueries'
import { RejectConcernModal } from './RejectConcernModal'
import { CloseTripWithoutOtpModal } from './CloseTripWithoutOtpModal'
import type { LiveTrip, DriverConcernItem, ConcernReason, ConcernStatus } from '../Types'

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
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false)
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false)

  const approveMutation = useApproveConcern()
  const rejectMutation = useRejectConcern()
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
  const concern = trip.concern

  const isOnTime = telemetry.delaySeverity === 'ON_TIME'
  const isDelayed = telemetry.delaySeverity === 'DELAYED'
  const isCritical = telemetry.delaySeverity === 'CRITICAL'

  const handleApproveConcern = async () => {
    if (!concern?.id) return
    try {
      await approveMutation.mutateAsync({
        id: concern.id,
        remark: 'Emergency distress incident accepted by live tracking desk admin.',
      })
      toast.success(`Incident alert on trip ${trip.code} accepted successfully.`)
    } catch {
      toast.error('Could not accept concern. Please try again.')
    }
  }

  const handleRejectConfirm = async (id: string, reason: string) => {
    await rejectMutation.mutateAsync({ id, reason })
    toast.success('Concern rejection reason recorded successfully.')
  }

  // Construct concern item projection for the modal
  const concernItemForModal: DriverConcernItem | null = concern
    ? {
        id: concern.id,
        tripId: trip.id,
        tripCode: trip.code,
        tripStatus: 'ONGOING',
        companyName: companyDisplay,
        type: 'EMERGENCY',
        reason: (concern.reason as ConcernReason) || 'OTHER',
        description: concern.description || 'Emergency incident en-route',
        status: (concern.status as ConcernStatus) || 'PENDING_REVIEW',
        remark: null,
        raisedAt: concern.raisedAt || new Date().toISOString(),
        latitude: telemetry.lastKnownLatitude,
        longitude: telemetry.lastKnownLongitude,
        driver: {
          id: driver.id || '',
          driverCode: driver.driverCode || 'DRV-N/A',
          fullName: driver.fullName || 'Assigned Driver',
          phone: driver.phone || '+91 90000 00000',
          district: driver.district || 'Ernakulam',
          vehicleType: driver.vehicleType || 'van',
          vehicleNumber: driver.vehicleNumber || 'KL-07-XX-0000',
          vehicleModel: driver.vehicleModel,
        },
        route: {
          pickupAddress: origin.address || 'Origin Depot',
          dropAddress: destination.address || 'Destination Hub',
          scheduledAt: telemetry.scheduledAt || new Date().toISOString(),
        },
      }
    : null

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
          {/* Emergency Distress Concern Banner */}
          {concern?.hasConcern && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-900 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 font-bold text-sm text-red-700">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                  <span>Distress Incident Alert: {concern.reason || 'Distress signal'}</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-mono ml-auto">
                  {concern.status || 'PENDING_REVIEW'}
                </span>
              </div>

              <p className="text-xs text-red-800 font-medium">{concern.description}</p>

              <div className="text-[10px] text-red-600 flex items-center justify-between pt-1 border-t border-red-500/20">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Reported: {concern.raisedAt ? new Date(concern.raisedAt).toLocaleString('en-IN', { hour12: true }) : 'N/A'}
                </span>
                <a
                  href={`tel:${driver.phone || ''}`}
                  className="font-bold underline flex items-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  Call Driver ({driver.phone || 'N/A'})
                </a>
              </div>

              {/* Action buttons inside drawer if pending */}
              {(!concern.status || concern.status === 'PENDING_REVIEW' || concern.status === 'OPEN') && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-red-500/20">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsRejectModalOpen(true)}
                    disabled={rejectMutation.isPending || approveMutation.isPending}
                    className="h-7 px-3 text-xs font-semibold text-rose-600 border-rose-500/30 hover:bg-rose-500/20 gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Reject</span>
                  </Button>
                  <Button
                    type="button"
                    onClick={handleApproveConcern}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                    className="h-7 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                  >
                    <Check className="w-3 h-3" />
                    <span>Accept Incident</span>
                  </Button>
                </div>
              )}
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
        {/* Reject Modal */}
        <RejectConcernModal
          concern={concernItemForModal}
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          onConfirm={handleRejectConfirm}
          isSubmitting={rejectMutation.isPending}
        />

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
