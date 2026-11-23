import React, { useState, useMemo } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { Dropdown } from '@/Components/Ui/Dropdown'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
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
  User,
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
              Agreed Fare: <MaskedAmount amount={trip.tripAmount} /> (Driver Share: <MaskedAmount amount={trip.driverShareAmount} />)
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

        {/* Driver Selection Dropdown (Common Design Component) */}
        <div>
          <Dropdown
            id="select-driver"
            label="Select Eligible Driver"
            required
            searchable={eligibleDrivers.length > 4}
            searchPlaceholder="Search driver name, code, vehicle..."
            value={selectedDriverId}
            onChange={(val) => setSelectedDriverId(val)}
            placeholder={`-- Choose Driver (${eligibleDrivers.length} eligible) --`}
            options={eligibleDrivers.map((driver) => {
              const isCurrent = trip.driverId === driver.id
              return {
                value: driver.id,
                label: `${driver.driverCode} - ${driver.fullName} (${driver.vehicleType || 'Vehicle'} • ${driver.vehicleNumber || 'No plate'})${driver.rating != null ? ` • ★${driver.rating.toFixed(1)}` : ''}${isCurrent ? ' (Current Driver)' : ''}`,
                badge: driver.isOnline ? 'Online' : 'Offline',
                badgeVariant: driver.isOnline ? 'success' : 'default',
              }
            })}
            leftIcon={<User className="w-4 h-4 text-primary" />}
          />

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
              <div className="p-2.5 bg-gray-50/50 border-t border-gray-200 space-y-1.5 max-h-48 overflow-y-auto">
                {ineligibleDrivers.map(({ driver, evaluation }) => (
                  <div
                    key={driver.id}
                    className="p-2 bg-white rounded-lg border border-gray-200 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-text">
                        {driver.driverCode} - {driver.fullName}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        Vehicle: {driver.vehicleType || 'None'} • {driver.isOnline ? 'Online' : 'Offline'}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 shrink-0">
                      {evaluation.conflictReasons[0] || 'Ineligible slot'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={assignMutation.isPending || eligibleDrivers.length === 0}
            className="bg-primary hover:bg-primary-dark text-white font-semibold px-5 py-2.5 rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {assignMutation.isPending
                ? 'Assigning Driver...'
                : trip.driverId
                ? 'Confirm Reassignment'
                : 'Confirm Assignment'}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
