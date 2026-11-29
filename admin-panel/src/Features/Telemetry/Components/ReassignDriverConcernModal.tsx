import React, { useState, useMemo } from 'react'
import {
  UserCheck,
  Truck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Phone,
  ShieldCheck,
  Building,
} from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { useReassignTrip, useTripsList } from '@/Features/Trips/Hooks/UseTripQueries'
import { isVehicleTypeMatching } from '@/Features/Trips/Utils/DriverEligibility'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Trip } from '@/Features/Trips/Types'
import type { DriverConcernItem } from '../Types'

interface ReassignDriverConcernModalProps {
  concern: DriverConcernItem | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const ReassignDriverConcernModal: React.FC<ReassignDriverConcernModalProps> = ({
  concern,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const reassignMutation = useReassignTrip()

  const { data: driversData, isLoading: isLoadingDrivers } = useDrivers(
    { status: 'ACTIVE' },
    { enabled: isOpen && Boolean(concern) }
  )

  const { data: tripsData } = useTripsList({ limit: 100 })

  const allDrivers = useMemo(() => driversData?.items || [], [driversData?.items])
  const activeTrips: Trip[] = useMemo(() => tripsData?.data || [], [tripsData?.data])

  // Extract scheduled date YYYY-MM-DD
  const scheduledDateStr = useMemo(() => {
    if (!concern?.route?.scheduledAt) return ''
    try {
      return new Date(concern.route.scheduledAt).toISOString().slice(0, 10)
    } catch {
      return ''
    }
  }, [concern])

  // Filter available drivers who are NOT assigned to a trip on the scheduled date and NOT on leave
  const { availableDrivers, ineligibleCount } = useMemo(() => {
    if (!concern) return { availableDrivers: [], ineligibleCount: 0 }

    let ineligible = 0
    const available = allDrivers.filter((driver) => {
      // Must be ACTIVE
      if (driver.status !== 'ACTIVE') {
        ineligible++
        return false
      }

      // Exclude the driver who reported the concern
      if (driver.id === concern.driver.id || driver.driverCode === concern.driver.driverCode) {
        ineligible++
        return false
      }

      // Exclude the trip's currently assigned driver
      const tripInList = activeTrips.find((t) => t.id === concern.tripId)
      if (tripInList && tripInList.driverId === driver.id) {
        ineligible++
        return false
      }

      // Must NOT be marked as on leave/unavailable on scheduled date
      if (
        scheduledDateStr &&
        Array.isArray(driver.unavailableDates) &&
        driver.unavailableDates.includes(scheduledDateStr)
      ) {
        ineligible++
        return false
      }

      // Must NOT have another assigned trip on the scheduled date
      if (
        scheduledDateStr &&
        Array.isArray(driver.tripAssignedDates) &&
        driver.tripAssignedDates.includes(scheduledDateStr)
      ) {
        ineligible++
        return false
      }

      // Buffer check: Conflict with trips scheduled within +/- 3 hours
      if (concern.route?.scheduledAt) {
        const concernTimeMs = new Date(concern.route.scheduledAt).getTime()
        const THREE_HOURS_MS = 3 * 60 * 60 * 1000
        const hasTripConflict = activeTrips.some((t) => {
          if (t.id === concern.tripId) return false
          if (t.driverId !== driver.id) return false
          if (t.status !== 'ASSIGNED' && t.status !== 'STARTED') return false
          const tripTime = t.scheduledDatetime
          if (!tripTime) return false
          const tTimeMs = new Date(tripTime).getTime()
          return Math.abs(tTimeMs - concernTimeMs) <= THREE_HOURS_MS
        })
        if (hasTripConflict) {
          ineligible++
          return false
        }
      }

      return true
    })

    // Sort: drivers with matching vehicle category first
    available.sort((a, b) => {
      const aMatch = isVehicleTypeMatching(a.vehicleType, concern.driver.vehicleType) ? 1 : 0
      const bMatch = isVehicleTypeMatching(b.vehicleType, concern.driver.vehicleType) ? 1 : 0
      return bMatch - aMatch
    })

    return { availableDrivers: available, ineligibleCount: ineligible }
  }, [allDrivers, activeTrips, concern, scheduledDateStr])

  if (!concern) return null

  const scheduledDateObj = new Date(concern.route.scheduledAt)
  const formattedScheduled = `${scheduledDateObj.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })} at ${scheduledDateObj.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })}`

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setReasonError(null)
    setErrorMessage(null)

    if (!selectedDriverId) {
      setErrorMessage('Please select an available replacement driver.')
      toast.warning('Please select an available replacement driver.')
      return
    }

    const defaultReason = `Pre-trip leave approved for ${concern.driver.fullName} (${concern.reason.replace(/_/g, ' ')}). Reassigned by operations desk.`
    const finalReason = reason.trim() || defaultReason

    if (finalReason.length < 5) {
      setReasonError('Reassignment reason must be at least 5 characters.')
      return
    }

    const selectedDriver = allDrivers.find((d) => d.id === selectedDriverId)

    try {
      await reassignMutation.mutateAsync({
        tripId: concern.tripId,
        driverId: selectedDriverId,
        reason: finalReason,
      })

      toast.success(
        `Driver ${selectedDriver?.fullName || 'Replacement Driver'} successfully reassigned to trip ${concern.tripCode}. Concern marked completed.`
      )
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to reassign trip driver.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reassign Trip Driver (${concern.tripCode})`}
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Trip Overview Box */}
        <div className="p-4 rounded-xl bg-surface border border-border text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-text font-mono">
                {concern.tripCode}
              </span>
              <span className="text-text-muted flex items-center gap-1 font-medium">
                <Building className="w-3.5 h-3.5" />
                {concern.companyName}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
              Leave Approved • Reassignment Required
            </span>
          </div>

          {/* Route info */}
          <div className="space-y-1.5">
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-text">From: </span>
                <span className="text-text-muted">{concern.route.pickupAddress}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-text">To: </span>
                <span className="text-text-muted">{concern.route.dropAddress}</span>
              </div>
            </div>
          </div>

          {/* Scheduled & Current Driver Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-border/60 text-[11px]">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" />
              <div>
                <span className="font-semibold text-text">Scheduled: </span>
                <span className="text-text-muted">{formattedScheduled}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-text-muted shrink-0" />
              <div>
                <span className="font-semibold text-text">Required Vehicle: </span>
                <span className="capitalize font-semibold text-primary">
                  {concern.driver.vehicleType}
                </span>
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-page border border-border/60 flex items-center justify-between text-[11px]">
            <div>
              <span className="text-text-muted">Current Driver on Leave: </span>
              <strong className="text-text">{concern.driver.fullName}</strong>
              <span className="text-text-muted"> ({concern.driver.driverCode})</span>
            </div>
            <span className="text-rose-600 font-semibold text-[10px] uppercase">
              Relieved
            </span>
          </div>
        </div>

        {/* Available Drivers List Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-text flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-primary" />
              <span>Available Drivers for Scheduled Date ({availableDrivers.length})</span>
            </label>
            {ineligibleCount > 0 && (
              <span className="text-[11px] text-text-muted">
                {ineligibleCount} unavailable / already assigned
              </span>
            )}
          </div>

          {isLoadingDrivers ? (
            <div className="p-6 text-center text-xs text-text-muted border border-border rounded-xl bg-page">
              Loading available drivers roster...
            </div>
          ) : availableDrivers.length === 0 ? (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">No available drivers found on this date.</p>
                <p className="text-[11px] text-text-muted mt-0.5">
                  All active drivers are either marked unavailable or already assigned to a trip on {scheduledDateStr || 'this date'}.
                </p>
              </div>
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 border border-border rounded-xl p-2 bg-page">
              {availableDrivers.map((driver) => {
                const isSelected = selectedDriverId === driver.id
                const matchesVehicle = isVehicleTypeMatching(
                  driver.vehicleType,
                  concern.driver.vehicleType
                )

                return (
                  <div
                    key={driver.id}
                    onClick={() => {
                      setSelectedDriverId(driver.id)
                      setErrorMessage(null)
                    }}
                    className={`p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 text-xs ${
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-2xs'
                        : 'border-border/70 bg-surface hover:border-border hover:bg-surface/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="replacementDriver"
                        id={`driver-${driver.id}`}
                        checked={isSelected}
                        onChange={() => {
                          setSelectedDriverId(driver.id)
                          setErrorMessage(null)
                        }}
                        className="text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <div className="flex items-center gap-2 font-bold text-text">
                          <span>{driver.fullName}</span>
                          <span className="text-[10px] font-mono font-normal text-text-muted">
                            ({driver.driverCode})
                          </span>
                          {matchesVehicle && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              Vehicle Match
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-text-muted mt-0.5">
                          <span className="capitalize">{driver.vehicleType} • {driver.vehicleNumber || 'No Plate'}</span>
                          <span>•</span>
                          <span>{driver.zone || driver.locality || 'Active Fleet'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] text-text-muted flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {driver.phone}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Operational Reassignment Reason */}
        <div className="space-y-1.5">
          <label
            htmlFor="reassignReason"
            className="block text-xs font-bold uppercase tracking-wider text-text"
          >
            Reassignment Reason / Operational Justification
          </label>
          <Textarea
            id="reassignReason"
            rows={2}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (reasonError) setReasonError(null)
            }}
            placeholder={`Pre-trip leave approved for ${concern.driver.fullName}. Reassigned by operations desk.`}
            className="text-xs"
          />
          {reasonError && (
            <p className="text-xs text-rose-600 font-medium">{reasonError}</p>
          )}
          {errorMessage && (
            <p className="text-xs text-rose-600 font-medium">{errorMessage}</p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={reassignMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={reassignMutation.isPending || !selectedDriverId}
            className="bg-primary hover:bg-primary/90 text-white font-medium cursor-pointer gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {reassignMutation.isPending ? 'Reassigning...' : 'Confirm Reassignment'}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
