import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { Alert } from '@/Components/Ui/Alert'
import { useEditPreStartTrip } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { AlertCircle } from 'lucide-react'
import type { Trip } from '../Types'

interface EditPreStartTripModalProps {
  trip: Trip
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const EditPreStartTripModal: React.FC<EditPreStartTripModalProps> = ({
  trip,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const initialDatetime = trip.scheduledDatetime
    ? new Date(trip.scheduledDatetime).toISOString().slice(0, 16)
    : ''

  const [vehicleNeeded, setVehicleNeeded] = useState<string>(trip.vehicleType || 'Car')
  const [pickupAddress, setPickupAddress] = useState(trip.pickupAddress || '')
  const [dropAddress, setDropAddress] = useState(trip.dropAddress || '')
  const [scheduledAt, setScheduledAt] = useState(initialDatetime)
  const [selectedDriverId, setSelectedDriverId] = useState(trip.driverId || '')
  const [notes, setNotes] = useState('')
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const editMutation = useEditPreStartTrip()
  const { data: driversData } = useDrivers({ status: 'ACTIVE' }, { enabled: isOpen })
  const activeDrivers = driversData?.items || []

  if (!isOpen) return null

  // Ensure trip is still in pre-start status (FR-1101, FR-1102)
  const isEditable = trip.status === 'ASSIGNED' || trip.status === 'UNASSIGNED'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!isEditable) {
      setErrorMessage('Trip has already started. Pre-start modifications are permanently locked (FR-1102).')
      return
    }

    if (!pickupAddress.trim() || pickupAddress.trim().length < 5) {
      setErrorMessage('Pickup address must be at least 5 characters.')
      return
    }
    if (!dropAddress.trim() || dropAddress.trim().length < 5) {
      setErrorMessage('Drop address must be at least 5 characters.')
      return
    }

    try {
      await editMutation.mutateAsync({
        id: trip.id,
        payload: {
          vehicleNeeded: vehicleNeeded.trim() || undefined,
          pickupAddress: pickupAddress.trim(),
          pickupLatitude: trip.pickupLatitude || 0,
          pickupLongitude: trip.pickupLongitude || 0,
          dropAddress: dropAddress.trim(),
          dropLatitude: trip.dropLatitude || 0,
          dropLongitude: trip.dropLongitude || 0,
          driverId: selectedDriverId || undefined,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
          notes: notes.trim() || undefined,
          opsOverrideConfirm,
        },
      })

      toast.success('Trip pre-start details updated successfully')
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update trip details.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Trip Details (Pre-Start) — ${trip.tripCode}`}
      description="Modify schedule, vehicle, route, or assigned driver before transit commences (FR-1101)"
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {!isEditable && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>This trip is already in transit. Pre-start modifications are locked per PRD FR-1102.</span>
          </div>
        )}

        {/* Schedule & Vehicle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-scheduled-at" className="text-xs font-semibold text-text block mb-1">
              Scheduled Pickup Time <span className="text-rose-500">*</span>
            </label>
            <Input
              id="edit-scheduled-at"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              disabled={!isEditable}
            />
          </div>

          <div>
            <label htmlFor="edit-vehicle-needed" className="text-xs font-semibold text-text block mb-1">
              Vehicle Requirement <span className="text-rose-500">*</span>
            </label>
            <Input
              id="edit-vehicle-needed"
              type="text"
              required
              placeholder="e.g. Car, Innova Crysta, Traveller"
              value={vehicleNeeded}
              onChange={(e) => setVehicleNeeded(e.target.value)}
              disabled={!isEditable}
            />
          </div>
        </div>

        {/* Pickup & Drop Addresses */}
        <div className="space-y-3">
          <div>
            <label htmlFor="edit-pickup-address" className="text-xs font-semibold text-text block mb-1">
              Pickup Address <span className="text-rose-500">*</span>
            </label>
            <Input
              id="edit-pickup-address"
              type="text"
              required
              placeholder="Enter complete pickup location"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              disabled={!isEditable}
            />
          </div>

          <div>
            <label htmlFor="edit-drop-address" className="text-xs font-semibold text-text block mb-1">
              Drop Address <span className="text-rose-500">*</span>
            </label>
            <Input
              id="edit-drop-address"
              type="text"
              required
              placeholder="Enter destination location"
              value={dropAddress}
              onChange={(e) => setDropAddress(e.target.value)}
              disabled={!isEditable}
            />
          </div>
        </div>

        {/* Assigned Driver */}
        <div>
          <Select
            id="edit-assigned-driver"
            label="Assigned Driver"
            value={selectedDriverId}
            onChange={(val) => setSelectedDriverId(val)}
            disabled={!isEditable}
            options={[
              { value: '', label: 'Unassigned (No driver assigned)' },
              ...activeDrivers.map((d) => ({
                value: d.id,
                label: `${d.fullName} (${d.driverCode || 'Active'}) — ${d.phone}`,
              })),
            ]}
          />
        </div>

        {/* Edit Justification Notes */}
        <div>
          <label htmlFor="edit-trip-notes" className="text-xs font-semibold text-text block mb-1">
            Dispatch Modification Notes
          </label>
          <Textarea
            id="edit-trip-notes"
            rows={2}
            placeholder="Reason for schedule adjustment or route change..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={!isEditable}
          />
        </div>

        {/* Operations Override Confirm */}
        <div className="flex items-start gap-2 pt-2">
          <input
            id="ops-override-confirm"
            type="checkbox"
            checked={opsOverrideConfirm}
            onChange={(e) => setOpsOverrideConfirm(e.target.checked)}
            className="mt-0.5 rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
            disabled={!isEditable}
          />
          <label htmlFor="ops-override-confirm" className="text-xs text-text cursor-pointer select-none">
            <strong>Confirm Operations Dispatch Override:</strong> Broadcast updated schedule notification to assigned driver and client SPOC.
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={editMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!isEditable || editMutation.isPending}
            className="bg-primary hover:bg-primary-dark text-white cursor-pointer"
          >
            {editMutation.isPending ? 'Saving Changes...' : 'Save & Broadcast Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
