import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useAssignTripDriver } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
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

  const assignMutation = useAssignTripDriver()
  const { data: driversData, isLoading: isLoadingDrivers } = useDrivers({ status: 'ACTIVE' })
  const activeDrivers = driversData?.items || []

  if (!isOpen || !trip) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!selectedDriverId) {
      setErrorMessage('Please select a driver from the active roster.')
      return
    }

    const driver = activeDrivers.find((d) => d.id === selectedDriverId)
    if (!driver) {
      setErrorMessage('Selected driver is no longer available.')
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

      onSuccess?.()
      onClose()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to assign driver to trip.'))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={trip.driverId ? `Reassign Driver to Trip ${trip.tripCode}` : `Assign Driver to Trip ${trip.tripCode}`}
      description={trip.driverId ? `Currently assigned: ${trip.driverName || 'Driver'}. Select replacement driver:` : "Select an available active driver from the fleet roster"}
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {/* Quick Trip Details */}
        <div className="p-3.5 bg-gray-50 border border-border rounded-xl text-xs space-y-1.5">
          <div className="flex items-center justify-between font-bold text-text">
            <span>Route Requirement:</span>
            <span className="font-mono text-primary">{trip.vehicleType}</span>
          </div>
          <p className="text-text-muted truncate">From: {trip.pickupAddress}</p>
          <p className="text-text-muted truncate">To: {trip.dropAddress}</p>
          <p className="text-text font-semibold">
            Trip Fare: ₹{trip.tripAmount.toLocaleString('en-IN')} (Driver Share: ₹{trip.driverShareAmount.toLocaleString('en-IN')})
          </p>
        </div>

        {/* Driver Selection */}
        <div>
          <label htmlFor="select-driver" className="text-xs font-bold text-text block mb-1.5">
            Select Active Driver
          </label>
          <select
            id="select-driver"
            className="w-full h-11 px-3 text-xs bg-surface border border-border rounded-xl text-text font-medium focus:outline-hidden focus:border-primary"
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(e.target.value)}
          >
            <option value="">-- Choose Driver --</option>
            {activeDrivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.driverCode} - {driver.fullName} ({driver.vehicleType || 'Vehicle'} • {driver.vehicleNumber || 'No plate'})
              </option>
            ))}
          </select>
          {isLoadingDrivers && (
            <span className="text-[11px] text-text-muted mt-1 block">Loading active roster...</span>
          )}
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
              ? trip.driverId ? 'Reassigning...' : 'Assigning...'
              : trip.driverId ? 'Confirm Reassignment' : 'Confirm Assignment'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
