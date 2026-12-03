import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ChevronDown, MapPin, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { Alert } from '@/Components/Ui/Alert'
import { LocationPickerModal } from '@/Components/Location/LocationPickerModal'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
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
  const [customerEmail, setCustomerEmail] = useState(
    trip.b2cDetail?.customerEmail || trip.contactEmail || ''
  )
  const [extraContactPhone, setExtraContactPhone] = useState(
    trip.b2cDetail?.extraContactPhone || trip.additionalPhones?.[0] || ''
  )
  const [notes, setNotes] = useState('')
  const [company, setCompany] = useState(trip.clientName || '')
  const [otpRequired, setOtpRequired] = useState<boolean>(trip.otpRequired ?? true)
  const [checklistItems, setChecklistItems] = useState<
    Array<{
      id: string
      label: string
      type?: 'checkbox' | 'photo' | 'number' | 'text'
      required: boolean
    }>
  >(
    trip.categoryView?.otherWorksDetails?.customChecklistConfig ||
      trip.customChecklistConfig ||
      []
  )
  const [driverMessage, setDriverMessage] = useState('')
  const [reason, setReason] = useState('')
  const [tripAmount, setTripAmount] = useState<string>(
    trip.tripAmount > 0 ? String(trip.tripAmount) : ''
  )
  const [confirmUpdatedAmount, setConfirmUpdatedAmount] = useState(false)
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState(false)
  const [activeMapPicker, setActiveMapPicker] = useState<'pickup' | 'destination' | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const { hasRole } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const canEditAmount = hasRole('SUPER_ADMIN', 'ADMIN') && canViewPrices

  const locationChanged =
    Math.abs(pickupLatitude - (trip.pickupLatitude || 0)) > 0.0001 ||
    Math.abs(pickupLongitude - (trip.pickupLongitude || 0)) > 0.0001 ||
    Math.abs(dropLatitude - (trip.dropLatitude || 0)) > 0.0001 ||
    Math.abs(dropLongitude - (trip.dropLongitude || 0)) > 0.0001

  const { data: routeEstimate, isFetching: isEstimatingFare } = useQuery({
    queryKey: [
      'trip-route-estimate',
      trip.orderId,
      pickupLatitude,
      pickupLongitude,
      dropLatitude,
      dropLongitude,
    ],
    queryFn: () =>
      orderApi.getOrderEstimate(trip.orderId!, undefined, {
        pickupLatitude,
        pickupLongitude,
        dropLatitude,
        dropLongitude,
      }),
    enabled: isOpen && locationChanged && Boolean(trip.orderId) && canViewPrices,
  })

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

    if (locationChanged && canEditAmount && !confirmUpdatedAmount) {
      markError(
        'confirmUpdatedAmount',
        'edit-confirm-updated-amount',
        'Please confirm the updated trip amount for the changed route.'
      )
    }
    if (locationChanged && canEditAmount && tripAmount && (isNaN(Number(tripAmount)) || Number(tripAmount) < 100)) {
      markError('tripAmount', 'edit-trip-amount-input', 'Trip amount must be at least ₹100.')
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
          customerEmail: customerEmail.trim() || null,
          extraContactPhone: extraContactPhone.trim() || null,
          scheduledAt: scheduledAt && scheduledAt !== initialDatetime ? scheduledDate.toISOString() : undefined,
          notes: notes.trim() || undefined,
          company: company.trim() || undefined,
          otpRequired,
          ...(canEditAmount && locationChanged && tripAmount
            ? { tripAmount: Number(tripAmount) }
            : {}),
          ...(trip.category === 'OTHER_WORKS'
            ? {
                customChecklistConfig: checklistItems
                  .filter((item) => item.label.trim().length > 0)
                  .map((item, idx) => ({
                    id: item.id || `step_${idx + 1}`,
                    label: item.label.trim(),
                    type: item.type || 'checkbox',
                    required: Boolean(item.required),
                  })),
              }
            : {}),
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
                Company Vehicle Type <span className="text-rose-500">*</span>
              </label>
              <Input
                id="edit-vehicle-needed"
                type="text"
                required
                placeholder="e.g. Car, Sedan, SUV"
                value={vehicleNeeded}
                onChange={(e) => setVehicleNeeded(e.target.value)}
                disabled={!isEditable}
              />
            </div>
          </div>

          {/* Company Vehicle Details */}
          <div className="p-3 rounded-xl bg-page/60 border border-border grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Vehicle</span>
              <p className="font-bold text-text mt-0.5">{trip.vehicleType || '—'}</p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Make &amp; Model</span>
              <p className="font-bold text-text mt-0.5">{trip.vehicleName || '—'}</p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Registration No.</span>
              <p className="font-bold font-mono text-text mt-0.5">{trip.vehicleNumber || '—'}</p>
            </div>
            <div>
              <span className="text-[10px] font-medium text-text-muted uppercase">Gear</span>
              <p className="font-bold text-text mt-0.5">
                {trip.transmission === 'AUTOMATIC'
                  ? 'Automatic'
                  : trip.transmission === 'MANUAL'
                    ? 'Manual'
                    : '—'}
              </p>
            </div>
          </div>

          {/* Pickup & Drop Addresses (Map-Only Selection) */}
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
                  Select on Map
                </button>
              </div>
              <Input
                id="edit-pickup-address"
                type="text"
                required
                readOnly
                onClick={() => isEditable && setActiveMapPicker('pickup')}
                placeholder="Click to select pickup location on map"
                value={pickupAddress}
                error={fieldErrors.pickupAddress}
                disabled={!isEditable}
                className="cursor-pointer bg-page/40"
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
                  Select on Map
                </button>
              </div>
              <Input
                id="edit-drop-address"
                type="text"
                required
                readOnly
                onClick={() => isEditable && setActiveMapPicker('destination')}
                placeholder="Click to select drop location on map"
                value={dropAddress}
                error={fieldErrors.dropAddress}
                disabled={!isEditable}
                className="cursor-pointer bg-page/40"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-extra-phone" className="text-xs font-semibold text-text block mb-1">
                Alternate Phone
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
                {isB2C ? 'Customer Email' : 'Contact Email'}
              </label>
              <Input
                id="edit-customer-email"
                type="email"
                placeholder="contact@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                disabled={!isEditable}
              />
            </div>
          </div>

          {/* Category-Specific Trip Controls */}
          {!isB2C && (
            <div className="p-3.5 rounded-xl border border-border bg-page/60 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold uppercase tracking-wider text-text-muted">
                  {(trip.category || 'DELIVERY').replace(/_/g, ' ')} Settings
                </span>
                <label className="inline-flex items-center gap-2 font-semibold text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={otpRequired}
                    onChange={(e) => setOtpRequired(e.target.checked)}
                    disabled={!isEditable}
                    className="accent-[#6F2794] w-4 h-4 cursor-pointer"
                  />
                  Require Closure OTP
                </label>
              </div>

              {trip.category === 'OTHER_WORKS' && (
                <div className="space-y-2 pt-2 border-t border-border/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-text-muted uppercase">
                      Driver Checklist Steps
                    </span>
                    {isEditable && checklistItems.length < 15 && (
                      <button
                        type="button"
                        onClick={() =>
                          setChecklistItems((prev) => [
                            ...prev,
                            {
                              id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              label: '',
                              type: 'checkbox',
                              required: false,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-primary bg-purple-50 hover:bg-purple-100 border border-purple-200 transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Add Step
                      </button>
                    )}
                  </div>

                  {checklistItems.length > 0 ? (
                    <div className="space-y-2">
                      {checklistItems.map((step, idx) => (
                        <div
                          key={step.id || `step-${idx}`}
                          className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-xl border border-border bg-surface"
                        >
                          <div className="relative w-full sm:w-28 shrink-0">
                            <select
                              aria-label={`Checklist step ${idx + 1} type`}
                              value={(step.type || 'checkbox').toLowerCase()}
                              disabled={!isEditable}
                              onChange={(e) =>
                                setChecklistItems((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          type: e.target.value as 'checkbox' | 'photo' | 'number' | 'text',
                                        }
                                      : item
                                  )
                                )
                              }
                              className="w-full h-9 pl-3 pr-8 appearance-none rounded-lg border border-border bg-surface text-xs font-semibold text-text cursor-pointer disabled:opacity-60"
                            >
                              <option value="checkbox">Checkbox</option>
                              <option value="photo">Photo</option>
                              <option value="number">Number</option>
                              <option value="text">Text</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                          </div>
                          <Input
                            value={step.label}
                            disabled={!isEditable}
                            onChange={(e) =>
                              setChecklistItems((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, label: e.target.value } : item
                                )
                              )
                            }
                            placeholder={`Step ${idx + 1} instruction`}
                            className="flex-1 min-w-0 h-9 text-xs"
                          />
                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-muted cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(step.required)}
                                disabled={!isEditable}
                                onChange={(e) =>
                                  setChecklistItems((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, required: e.target.checked } : item
                                    )
                                  )
                                }
                                className="accent-[#6F2794] cursor-pointer"
                              />
                              Required
                            </label>
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() =>
                                  setChecklistItems((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label={`Remove checklist step ${idx + 1}`}
                                className="p-1.5 rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-text-muted">No checklist steps configured yet.</p>
                  )}
                </div>
              )}

              {trip.category === 'VEHICLE_CHANGE' && (
                <p className="text-text-muted pt-1 border-t border-border/70">
                  Primary Vehicle: <strong className="text-text">{trip.vehicleType}</strong>
                  {trip.vehicleNumber ? ` (${trip.vehicleNumber})` : ''} • Key Handover:{' '}
                  <strong className="text-text">
                    {trip.categoryView?.vehicleChangeDetails?.handoverChecklist?.keyHandoverConfirmed ||
                    trip.categoryView?.vehicleChangeDetails?.keyHandoverConfirmed
                      ? 'Confirmed'
                      : 'Pending'}
                  </strong>
                </p>
              )}
            </div>
          )}

          {locationChanged && canViewPrices && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-900">
                  Route Changed — Confirm Updated Trip Amount
                </span>
                {isEstimatingFare ? (
                  <span className="text-amber-700">Recalculating chart fare...</span>
                ) : routeEstimate?.clientEstimate ? (
                  <div className="flex items-center gap-2">
                    <span className="text-amber-800">
                      New Est. ({routeEstimate.clientEstimate.distanceKm} km):{' '}
                      <strong className="font-mono">₹{routeEstimate.clientEstimate.estimatedFare}</strong>
                    </span>
                    {canEditAmount && (
                      <button
                        type="button"
                        onClick={() => {
                          setTripAmount(String(routeEstimate.clientEstimate!.estimatedFare))
                          setConfirmUpdatedAmount(true)
                          clearFieldError('tripAmount')
                          clearFieldError('confirmUpdatedAmount')
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                      >
                        Apply ₹{routeEstimate.clientEstimate.estimatedFare}
                      </button>
                    )}
                  </div>
                ) : null}
              </div>

              {canEditAmount ? (
                <div className="space-y-2">
                  <div className="max-w-xs">
                    <label htmlFor="edit-trip-amount-input" className="block text-[11px] font-semibold text-amber-900 mb-1">
                      Updated Trip Amount (₹)
                    </label>
                    <Input
                      id="edit-trip-amount-input"
                      type="number"
                      min="100"
                      step="any"
                      value={tripAmount}
                      onChange={(e) => {
                        setTripAmount(e.target.value)
                        clearFieldError('tripAmount')
                      }}
                      error={fieldErrors.tripAmount}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
                    <input
                      id="edit-confirm-updated-amount"
                      type="checkbox"
                      checked={confirmUpdatedAmount}
                      onChange={(e) => {
                        setConfirmUpdatedAmount(e.target.checked)
                        clearFieldError('confirmUpdatedAmount')
                      }}
                      className="accent-[#6F2794] w-4 h-4 cursor-pointer"
                    />
                    <span>I confirm the trip amount (₹{tripAmount || '—'}) for the updated route</span>
                  </label>
                </div>
              ) : (
                <p className="text-amber-800">
                  Route changed. An Admin or Accounts user must review/confirm the trip amount if needed.
                </p>
              )}

              {fieldErrors.confirmUpdatedAmount && (
                <p className="text-xs text-rose-600 font-medium">{fieldErrors.confirmUpdatedAmount}</p>
              )}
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
              setConfirmUpdatedAmount(false)
              clearFieldError('pickupAddress')
              clearFieldError('confirmUpdatedAmount')
            } else {
              setDropAddress(loc.address)
              setDropLatitude(loc.lat)
              setDropLongitude(loc.lng)
              setConfirmUpdatedAmount(false)
              clearFieldError('dropAddress')
              clearFieldError('confirmUpdatedAmount')
            }
          }}
        />
      )}
    </>
  )
}
