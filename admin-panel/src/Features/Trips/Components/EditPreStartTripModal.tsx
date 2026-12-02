import React, { useState } from 'react'
import { AlertCircle, MapPin } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { Alert } from '@/Components/Ui/Alert'
import { LocationPickerModal } from '@/Components/Location/LocationPickerModal'
import { useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getDriverAvailabilityBadgeMeta } from '@/Features/Orders/Utils/CandidateDriverUtils'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { useEditPreStartTrip } from '../Hooks/UseTripQueries'
import type { Trip } from '../Types'

interface EditPreStartTripModalProps {
  trip: Trip
  isOpen: boolean
  onClose: () => void
  onSuccess?: (updatedTrip: Trip) => void
}

export const EditPreStartTripModal: React.FC<EditPreStartTripModalProps> = ({
  trip,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const initialDatetime = trip.scheduledDatetime
    ? new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'short',
        timeStyle: 'short',
        hourCycle: 'h23',
      }).format(new Date(trip.scheduledDatetime)).replace(' ', 'T')
    : ''

  const isB2C = trip.entityType === 'B2C' || trip.b2cDetail != null

  const [vehicleNeeded, setVehicleNeeded] = useState<string>(trip.vehicleType || 'Car')
  const [pickupAddress, setPickupAddress] = useState(trip.pickupAddress || '')
  const [pickupLatitude, setPickupLatitude] = useState<number>(trip.pickupLatitude || 0)
  const [pickupLongitude, setPickupLongitude] = useState<number>(trip.pickupLongitude || 0)
  const [dropAddress, setDropAddress] = useState(trip.dropAddress || '')
  const [dropLatitude, setDropLatitude] = useState<number>(trip.dropLatitude || 0)
  const [dropLongitude, setDropLongitude] = useState<number>(trip.dropLongitude || 0)
  const [scheduledAt, setScheduledAt] = useState(initialDatetime)
  const [selectedDriverId, setSelectedDriverId] = useState(trip.driverId || '')
  const [pickupRegionId, setPickupRegionId] = useState(trip.pickupRegionId || '')
  const [contactName, setContactName] = useState(trip.contactPersonName || '')
  const [contactPhone, setContactPhone] = useState(trip.contactPersonPhone || '')
  const [customerEmail, setCustomerEmail] = useState(trip.b2cDetail?.customerEmail || '')
  const [extraContactPhone, setExtraContactPhone] = useState(trip.b2cDetail?.extraContactPhone || '')
  const [notes, setNotes] = useState('')
  const [company, setCompany] = useState(trip.clientName || '')
  const [otpRequired, setOtpRequired] = useState<boolean>(trip.otpRequired ?? true)
  const [driverMessage, setDriverMessage] = useState('')
  const [reason, setReason] = useState('')
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState(false)
  const [activeMapPicker, setActiveMapPicker] = useState<'pickup' | 'destination' | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const editMutation = useEditPreStartTrip()
  const { data: driversData } = useDrivers({ status: 'ACTIVE' }, { enabled: isOpen })
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const scheduledDate = new Date(`${scheduledAt}+05:30`)
  const { data: candidates = [] } = useSuggestedDrivers({
    scheduledAt: Number.isFinite(scheduledDate.getTime()) ? scheduledDate.toISOString() : undefined,
    excludeTripId: trip.id,
    pickupLatitude,
    pickupLongitude,
  }, isOpen)
  const candidatesById = new Map(candidates.map((candidate, index) => [candidate.id, { candidate, index }]))
  const activeDrivers = [...(driversData?.items || [])].sort((a, b) =>
    (candidatesById.get(a.id)?.index ?? Infinity) - (candidatesById.get(b.id)?.index ?? Infinity)
  )
  const requiresOverride = selectedDriverId !== trip.driverId &&
    candidatesById.get(selectedDriverId)?.candidate.requiresOverride
  const regions = regionsData?.items || []

  if (!isOpen) return null

  // pre-start and active trips are editable by authorized staff
  const isEditable = trip.isEditable ?? trip.status === 'ASSIGNED'

  const scrollToField = (elementId: string) => {
    const el = document.getElementById(elementId)
    if (!el) return
    el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    el.focus?.({ preventScroll: true })
  }

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setFieldErrors({})

    if (!isEditable) {
      setErrorMessage('Only trips that have not started can be edited.')
      return
    }

    const nextErrors: Record<string, string> = {}
    let firstInvalidId: string | null = null

    const markError = (field: string, elementId: string, msg: string) => {
      nextErrors[field] = msg
      if (!firstInvalidId) firstInvalidId = elementId
    }

    if (!pickupAddress.trim() || pickupAddress.trim().length < 5) {
      markError('pickupAddress', 'edit-pickup-address', 'Pickup address must be at least 5 characters.')
    }
    if (!dropAddress.trim() || dropAddress.trim().length < 5) {
      markError('dropAddress', 'edit-drop-address', 'Drop address must be at least 5 characters.')
    }
    if (contactName.trim() && contactName.trim().length < 2) {
      markError('contactName', 'edit-contact-name', 'Contact name must be at least 2 characters.')
    }
    if (reason.trim().length < 5) {
      markError('reason', 'edit-trip-reason', 'Mandatory edit reason is required (minimum 5 characters).')
    }
    if (requiresOverride && !opsOverrideConfirm) {
      markError('opsOverrideConfirm', 'ops-override-confirm', 'Please confirm the dispatch override for this driver.')
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      if (firstInvalidId) scrollToField(firstInvalidId)
      return
    }

    try {
      const updated = await editMutation.mutateAsync({
        id: trip.id,
        payload: {
          vehicleNeeded: vehicleNeeded.trim() || undefined,
          pickupAddress: pickupAddress.trim(),
          pickupLatitude,
          pickupLongitude,
          dropAddress: dropAddress.trim(),
          dropLatitude,
          dropLongitude,
          driverId: selectedDriverId || undefined,
          pickupRegionId: pickupRegionId ? pickupRegionId : undefined,
          contactName: contactName.trim() || undefined,
          contactPhone: contactPhone.trim() || undefined,
          ...(isB2C
            ? {
                customerEmail: customerEmail.trim() || null,
                extraContactPhone: extraContactPhone.trim() || null,
              }
            : {}),
          scheduledAt: scheduledAt && scheduledAt !== initialDatetime ? scheduledDate.toISOString() : undefined,
          notes: notes.trim() || undefined,
          company: company.trim() || undefined,
          otpRequired,
          driverMessage: driverMessage.trim() || undefined,
          reason: reason.trim(),
          opsOverrideConfirm,
        },
      })

      toast.success('Trip pre-start details updated and logged')
      onSuccess?.(updated)
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update trip details.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`Edit Trip Details (Pre-Start) — ${trip.tripCode}`}
        description="Modify schedule, vehicle, route, region, contacts, driver, or send a driver audit message. All changes are logged and broadcast."
        className="max-w-2xl"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          {!isEditable && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Only trips that have not started can be edited.</span>
            </div>
          )}

          {/* Schedule & Vehicle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-scheduled-at" className="text-xs font-semibold text-text block mb-1">
                Trip Start Time (IST) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="edit-scheduled-at"
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                disabled={!isEditable}
              />
              {scheduledAt && !Number.isNaN(new Date(scheduledAt).getTime()) && (
                <p className="text-[11px] text-primary font-medium mt-1">
                  Driver can report from{' '}
                  {new Date(new Date(scheduledAt).getTime() - 60 * 60 * 1000).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}{' '}
                  (up to 1 hr before trip start)
                </p>
              )}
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

          {/* Pickup & Drop Addresses with Map Picker */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="edit-pickup-address" className="text-xs font-semibold text-text">
                  Pickup Address <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setActiveMapPicker('pickup')}
                  disabled={!isEditable}
                  className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <MapPin className="w-3 h-3" />
                  Pin on Map
                </button>
              </div>
              <Input
                id="edit-pickup-address"
                type="text"
                required
                placeholder="Enter complete pickup location"
                value={pickupAddress}
                onChange={(e) => {
                  setPickupAddress(e.target.value)
                  clearFieldError('pickupAddress')
                }}
                error={fieldErrors.pickupAddress}
                disabled={!isEditable}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="edit-drop-address" className="text-xs font-semibold text-text">
                  Drop Address <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setActiveMapPicker('destination')}
                  disabled={!isEditable}
                  className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <MapPin className="w-3 h-3" />
                  Pin on Map
                </button>
              </div>
              <Input
                id="edit-drop-address"
                type="text"
                required
                placeholder="Enter destination location"
                value={dropAddress}
                onChange={(e) => {
                  setDropAddress(e.target.value)
                  clearFieldError('dropAddress')
                }}
                error={fieldErrors.dropAddress}
                disabled={!isEditable}
              />
            </div>
          </div>

          {/* Driver & Pickup Region */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              id="edit-assigned-driver"
              label="Assigned Driver"
              value={selectedDriverId}
              onChange={(value) => {
                setSelectedDriverId(value)
                setOpsOverrideConfirm(false)
              }}
              disabled={!isEditable}
              options={[
                { value: '', label: 'Unassigned (No driver assigned)' },
                ...activeDrivers.map((driver) => {
                  const entry = candidatesById.get(driver.id)
                  return {
                    value: driver.id,
                    label: `${driver.fullName} (${driver.driverCode || 'Active'}) — ${driver.phone}`,
                    badge: entry?.candidate.availabilityLabel,
                    description: entry ? getDriverAvailabilityBadgeMeta(entry.candidate).description : undefined,
                  }
                }),
              ]}
            />

            <Select
              id="edit-pickup-region"
              label="Pickup Region"
              value={pickupRegionId}
              onChange={(val) => setPickupRegionId(val)}
              disabled={!isEditable}
              options={[
                { value: '', label: 'Keep Current / Unscoped' },
                ...regions.map((r) => ({
                  value: r.id,
                  label: r.name,
                })),
              ]}
            />
          </div>

          {/* Contact Details (FR-1107) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-contact-name" className="text-xs font-semibold text-text block mb-1">
                Contact Name
              </label>
              <Input
                id="edit-contact-name"
                type="text"
                placeholder="SPOC or customer name"
                value={contactName}
                onChange={(e) => {
                  setContactName(e.target.value)
                  clearFieldError('contactName')
                }}
                error={fieldErrors.contactName}
                disabled={!isEditable}
              />
            </div>

            <div>
              <label htmlFor="edit-contact-phone" className="text-xs font-semibold text-text block mb-1">
                Contact Phone
              </label>
              <Input
                id="edit-contact-phone"
                type="text"
                placeholder="+919876543210"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                disabled={!isEditable}
              />
            </div>
          </div>

          {isB2C && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-extra-phone" className="text-xs font-semibold text-text block mb-1">
                  Alternate Phone (FR-1107)
                </label>
                <Input
                  id="edit-extra-phone"
                  type="text"
                  placeholder="+919800000000"
                  value={extraContactPhone}
                  onChange={(e) => setExtraContactPhone(e.target.value)}
                  disabled={!isEditable}
                />
              </div>

              <div>
                <label htmlFor="edit-customer-email" className="text-xs font-semibold text-text block mb-1">
                  Customer Email (FR-1107)
                </label>
                <Input
                  id="edit-customer-email"
                  type="email"
                  placeholder="customer@example.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  disabled={!isEditable}
                />
              </div>
            </div>
          )}

          {/* Mandatory Audit Reason */}
          <div>
            <label htmlFor="edit-trip-reason" className="text-xs font-semibold text-text block mb-1">
              Edit Reason (Audit Log) <span className="text-rose-500">*</span>
            </label>
            <Textarea
              id="edit-trip-reason"
              rows={2}
              required
              placeholder="Explain why this trip is being modified (min 5 characters)..."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                clearFieldError('reason')
              }}
              error={fieldErrors.reason}
              disabled={!isEditable}
            />
          </div>

          {/* Optional Dispatch Notes */}
          <div>
            <label htmlFor="edit-trip-notes" className="text-xs font-semibold text-text block mb-1">
              Dispatch Notes (Optional)
            </label>
            <Input
              id="edit-trip-notes"
              type="text"
              placeholder="Additional driver instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!isEditable}
            />
          </div>

          {/* Client Label & Driver Audit Message */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-trip-company" className="text-xs font-semibold text-text block mb-1">
                Client / Company Label
              </label>
              <Input
                id="edit-trip-company"
                type="text"
                placeholder="Client or partner name"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                disabled={!isEditable}
              />
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="edit-otp-required"
                type="checkbox"
                checked={otpRequired}
                onChange={(e) => setOtpRequired(e.target.checked)}
                className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
                disabled={!isEditable}
              />
              <label htmlFor="edit-otp-required" className="text-xs font-semibold text-text cursor-pointer select-none">
                Require OTP to Close Trip
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="edit-driver-message" className="text-xs font-semibold text-text block mb-1">
              Driver Audit / Message (Sent to Driver App)
            </label>
            <Textarea
              id="edit-driver-message"
              rows={2}
              placeholder="Optional audit note or direct message sent as a notification to the driver app..."
              value={driverMessage}
              onChange={(e) => setDriverMessage(e.target.value)}
              disabled={!isEditable}
            />
          </div>

          {/* Operations Override Confirm */}
          <div className="space-y-1 pt-1">
            <div className="flex items-start gap-2">
              <input
                id="ops-override-confirm"
                type="checkbox"
                checked={opsOverrideConfirm}
                onChange={(e) => {
                  setOpsOverrideConfirm(e.target.checked)
                  clearFieldError('opsOverrideConfirm')
                }}
                className={`mt-0.5 rounded text-primary focus:ring-primary h-4 w-4 ${
                  fieldErrors.opsOverrideConfirm ? 'border-rose-500 ring-1 ring-rose-500' : 'border-gray-300'
                }`}
                disabled={!isEditable}
              />
              <label htmlFor="ops-override-confirm" className="text-xs text-text cursor-pointer select-none">
                Confirm override for unmarked availability or a late or unknown pickup arrival
              </label>
            </div>
            {fieldErrors.opsOverrideConfirm && (
              <p className="text-xs font-medium text-danger" role="alert">
                {fieldErrors.opsOverrideConfirm}
              </p>
            )}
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

      {activeMapPicker && (
        <LocationPickerModal
          isOpen={true}
          onClose={() => setActiveMapPicker(null)}
          title={activeMapPicker === 'pickup' ? 'Select Pickup Location' : 'Select Destination'}
          pointType={activeMapPicker}
          currentAddress={activeMapPicker === 'pickup' ? pickupAddress : dropAddress}
          initialCoords={
            activeMapPicker === 'pickup'
              ? { lat: pickupLatitude || 9.9816, lng: pickupLongitude || 76.2755 }
              : { lat: dropLatitude || 10.0104, lng: dropLongitude || 76.3639 }
          }
          onConfirm={(loc) => {
            if (activeMapPicker === 'pickup') {
              setPickupAddress(loc.address)
              setPickupLatitude(loc.lat)
              setPickupLongitude(loc.lng)
            } else {
              setDropAddress(loc.address)
              setDropLatitude(loc.lat)
              setDropLongitude(loc.lng)
            }
          }}
        />
      )}
    </>
  )
}
