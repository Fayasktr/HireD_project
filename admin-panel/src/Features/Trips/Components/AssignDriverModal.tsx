import React, { useState, useMemo } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useAssignTripDriver } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import {
  evaluateDriverEligibility,
  filterEligibleDrivers,
} from '../Utils/DriverEligibility'
import {
  Calendar,
  Car,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import type { Trip } from '../Types'

interface AssignDriverModalProps {
  trip: Trip | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const AssignDriverModal: React.FC<AssignDriverModalProps> = ({
  trip,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showIneligible, setShowIneligible] = useState(false)

  const assignMutation = useAssignTripDriver()
  const { data: driversData, isLoading: isLoadingDrivers } = useDrivers(
    { status: 'ACTIVE' },
    { enabled: isOpen && Boolean(trip) }
  )
  const activeDrivers = useMemo(() => driversData?.items || [], [driversData?.items])

  const tripDate = trip?.scheduledDatetime ? trip.scheduledDatetime.slice(0, 10) : ''
  const tripTime =
    trip?.scheduledDatetime && trip.scheduledDatetime.includes('T')
      ? trip.scheduledDatetime.split('T')[1].slice(0, 5)
      : ''

  // Compute eligible and ineligible drivers
  const { eligibleDrivers, ineligibleDrivers } = useMemo(() => {
    if (!trip) return { eligibleDrivers: [], ineligibleDrivers: [] }

    const eligible = filterEligibleDrivers(activeDrivers, trip)
    const ineligible = activeDrivers
      .map((driver) => ({
        driver,
        evaluation: evaluateDriverEligibility(driver, trip),
      }))
      .filter((item) => !item.evaluation.isEligible)

    return { eligibleDrivers: eligible, ineligibleDrivers: ineligible }
  }, [activeDrivers, trip])

  if (!isOpen || !trip) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!selectedDriverId) {
      setErrorMessage('Please select a driver from the eligible roster.')
      toast.warning('Please select a driver from the eligible roster.')
      return
    }

    const driver = activeDrivers.find((d) => d.id === selectedDriverId)
    if (!driver) {
      setErrorMessage('Selected driver is no longer available.')
      toast.warning('Selected driver is no longer available.')
      return
    }

    try {
      await assignMutation.mutateAsync({
        tripId: trip.id,
        driverId: driver.id,
        driverName: driver.fullName,
        driverPhone: driver.phone,
        driverVehicleNumber: driver.vehicleNumber || undefined,
      })

      if (trip.driverId) {
        toast.edit(`Driver ${driver.fullName} reassigned to trip successfully`)
      } else {
        toast.success(`Driver ${driver.fullName} assigned to trip successfully`)
      }
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to assign driver to trip.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        trip.driverId
          ? `Reassign Driver to Trip ${trip.tripCode}`
          : `Assign Driver to Trip ${trip.tripCode}`
      }
      description={
        trip.driverId
          ? `Currently assigned: ${trip.driverName || 'Driver'}. Select replacement driver:`
          : 'Showing available drivers matching vehicle type and schedule window'
      }
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {/* Quick Trip Details Banner */}
        <div className="p-3.5 bg-gray-50 border border-border rounded-xl text-xs space-y-2">
          <div className="flex items-center justify-between font-bold text-text">
            <span className="flex items-center gap-1.5 text-text-muted">
              <Car className="w-4 h-4 text-primary shrink-0" />
              Required Vehicle:
            </span>
            <span className="px-2 py-0.5 bg-primary/10 text-primary rounded-md font-semibold font-mono text-[11px]">
              {trip.vehicleType}
            </span>
          </div>

          <div className="flex items-center justify-between text-text">
            <span className="flex items-center gap-1.5 text-text-muted">
              <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
              Slot / Schedule:
            </span>
            <span className="font-semibold text-text">
              {tripDate} {tripTime && `at ${tripTime}`}
            </span>
          </div>

          <div className="pt-1 border-t border-gray-200 text-text-muted text-[11px] space-y-0.5">
            <p className="truncate">
              <strong className="text-text">Route:</strong> {trip.pickupAddress.split(',')[0]} →{' '}
              {trip.dropAddress.split(',')[0]}
            </p>
            <p className="text-text font-medium">
              Agreed Fare: ₹{trip.tripAmount.toLocaleString('en-IN')} (Driver Share: ₹
              {trip.driverShareAmount.toLocaleString('en-IN')})
            </p>
          </div>
        </div>

        {/* Dynamic Criteria Filter Notice */}
        <div className="flex items-center justify-between text-xs px-3 py-2 bg-blue-50/80 border border-blue-200 rounded-xl text-blue-900 font-medium">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            Filtered by: <strong className="font-semibold">{trip.vehicleType}</strong> on{' '}
            <strong className="font-semibold">{tripDate}</strong>
          </span>
          <span className="font-bold bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full text-[10px]">
            {eligibleDrivers.length} Available
          </span>
        </div>

        {/* Driver Selection Dropdown */}
        <div>
          <label htmlFor="select-driver" className="text-xs font-bold text-text block mb-1.5">
            Select Eligible Driver <span className="text-rose-500">*</span>
          </label>
          <select
            id="select-driver"
            className="w-full h-11 px-3 text-xs bg-surface border border-border rounded-xl text-text font-medium focus:outline-hidden focus:border-primary cursor-pointer"
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(e.target.value)}
          >
            <option value="">
              -- Choose Driver ({eligibleDrivers.length} eligible) --
            </option>
            {eligibleDrivers.map((driver) => {
              const isCurrent = trip.driverId === driver.id
              return (
                <option key={driver.id} value={driver.id}>
                  {driver.driverCode} - {driver.fullName} ({driver.vehicleType || 'Vehicle'} •{' '}
                  {driver.vehicleNumber || 'No plate'}) • {driver.isOnline ? 'Online' : 'Offline'}
                  {driver.rating != null ? ` • ★${driver.rating.toFixed(1)}` : ''}
                  {isCurrent ? ' (Current Driver)' : ''}
                </option>
              )
            })}
          </select>

          {isLoadingDrivers && (
            <span className="text-[11px] text-text-muted mt-1 block">
              Checking fleet roster and availability schedules...
            </span>
          )}

          {eligibleDrivers.length === 0 && !isLoadingDrivers && (
            <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">No Available Drivers Found</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  No active drivers match vehicle category &apos;{trip.vehicleType}&apos; with an
                  open slot on {tripDate}. Drivers may have marked calendar leave, be assigned to
                  another booking, or operate different vehicle types.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Ineligible Drivers Inspection (Collapsible) */}
        {ineligibleDrivers.length > 0 && (
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowIneligible(!showIneligible)}
              className="w-full px-3 py-2 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-text-muted flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>View {ineligibleDrivers.length} Ineligible Driver(s) & Conflict Reasons</span>
              {showIneligible ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showIneligible && (
              <div className="p-3 bg-white space-y-2 max-h-40 overflow-y-auto text-xs border-t border-gray-200">
                {ineligibleDrivers.map(({ driver, evaluation }) => (
                  <div
                    key={driver.id}
                    className="p-2 bg-gray-50/70 border border-gray-200 rounded-lg space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-text">
                        {driver.driverCode} - {driver.fullName}
                      </span>
                      <span className="text-[10px] text-text-muted">
                        {driver.vehicleType || 'No vehicle'}
                      </span>
                    </div>
                    <ul className="text-[11px] text-rose-700 list-disc list-inside space-y-0.5">
                      {evaluation.conflictReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dispatch Rules Footer */}
        <div className="p-2.5 bg-gray-50/60 rounded-xl border border-gray-200 text-[11px] text-text-muted space-y-1">
          <span className="font-bold text-text flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Automated Dispatch Rules Enforced:
          </span>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
            <span>✓ Active, verified driver account</span>
            <span>✓ Exact vehicle category match</span>
            <span>✓ Open on driver availability calendar</span>
            <span>✓ Zero conflicting bookings on date</span>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={assignMutation.isPending || !selectedDriverId}
            className="bg-primary hover:bg-primary-dark text-white font-semibold px-4 cursor-pointer"
          >
            {assignMutation.isPending
              ? trip.driverId
                ? 'Reassigning...'
                : 'Assigning...'
              : trip.driverId
              ? 'Confirm Reassignment'
              : 'Confirm Assignment'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
