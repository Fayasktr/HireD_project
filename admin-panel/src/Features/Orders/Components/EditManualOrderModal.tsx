import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { getCountryPhoneRule, extractLocalPhoneDigits, validatePhoneForCountry } from '@/Components/Ui/PhoneInput.constants'
import { Alert } from '@/Components/Ui/Alert'
import { useUpdateOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Building2, MapPin, Calendar, Clock, User, Car, IndianRupee, Mail, Phone } from 'lucide-react'
import { MapLocationPicker } from '@/Features/Trips/Components/MapLocationPicker'
import { OrderCategoryEditSection } from './OrderCategoryEditSection'
import type { Order, OrderCustomChecklistItem, UpdateManualOrderInput } from '@/Features/Orders/Types'

interface EditManualOrderModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface EditManualOrderFormProps {
  order: Order
  onClose: () => void
  onSuccess?: () => void
}

const BASE_VEHICLE_OPTIONS = [
  { value: 'Car', label: 'Car' },
  { value: 'Sedan', label: 'Sedan' },
  { value: 'SUV', label: 'SUV' },
  { value: 'Hatchback', label: 'Hatchback' },
  { value: 'MUV', label: 'MUV' },
  { value: 'Van', label: 'Van' },
  { value: 'Pickup', label: 'Pickup' },
  { value: 'Traveller', label: 'Traveller' },
  { value: 'Truck', label: 'Truck' },
]

function resolveInitialVehicleType(raw?: string | null): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return 'Car'
  const match = BASE_VEHICLE_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === trimmed.toLowerCase()
  )
  return match ? match.value : trimmed
}

const CATEGORY_LABELS: Record<string, string> = {
  DELIVERY: 'Delivery',
  RETURN: 'Return',
  VEHICLE_CHANGE: 'Vehicle Change',
  OTHER_WORKS: 'Other Works',
}

const EditManualOrderForm: React.FC<EditManualOrderFormProps> = ({
  order,
  onClose,
  onSuccess,
}) => {
  const updateMutation = useUpdateOrder()
  const { hasRole } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const canEditAmount = hasRole('SUPER_ADMIN', 'ADMIN') && canViewPrices

  const rawVehicleType = order.vehicle?.vehicleType || order.vehicleNeeded
  const initialVehicleType = resolveInitialVehicleType(rawVehicleType)
  const vehicleOptions = BASE_VEHICLE_OPTIONS.some((o) => o.value === initialVehicleType)
    ? BASE_VEHICLE_OPTIONS
    : [{ value: initialVehicleType, label: initialVehicleType }, ...BASE_VEHICLE_OPTIONS]

  const initialFare = order.fare ?? order.amount ?? order.estimatedAmount

  const [pickupAddress, setPickupAddress] = useState<string>(order.pickupAddress || '')
  const [dropAddress, setDropAddress] = useState<string>(order.dropAddress || '')
  const [pickupCoord, setPickupCoord] = useState<{ latitude: number; longitude: number }>({
    latitude: order.pickupLatitude || 0,
    longitude: order.pickupLongitude || 0,
  })
  const [dropCoord, setDropCoord] = useState<{ latitude: number; longitude: number }>({
    latitude: order.dropLatitude || 0,
    longitude: order.dropLongitude || 0,
  })
  const [vehicleNeeded, setVehicleNeeded] = useState<string>(initialVehicleType)
  const [gearType, setGearType] = useState<'AUTOMATIC' | 'MANUAL'>(
    order.gearType === 'MANUAL' ? 'MANUAL' : 'AUTOMATIC'
  )
  const [isElectric, setIsElectric] = useState<boolean>(
    Boolean(order.fuelType === 'ELECTRIC' || order.isElectric)
  )
  const [vehicleNumber, setVehicleNumber] = useState<string>(
    order.vehicle?.vehicleNumber || order.vehicleNumber || ''
  )
  const [distanceKm] = useState<number | string>(order.distanceKm || 0)
  const [etaMinutes] = useState<number | string>(order.etaMinutes || 0)
  const [scheduledDate, setScheduledDate] = useState<string>(order.scheduledDate || '')
  const [scheduledTime, setScheduledTime] = useState<string>(order.scheduledTime || '10:00')
  const [fare, setFare] = useState<string>(initialFare != null ? String(initialFare) : '')
  const [contactName, setContactName] = useState<string>(order.contactName || '')
  const [countryCode, setCountryCode] = useState<string>('+91')
  const [contactPhone, setContactPhone] = useState<string>(
    extractLocalPhoneDigits(order.contactPhone || '', '+91')
  )
  const [contactEmail, setContactEmail] = useState<string>(order.contactEmail || '')
  const [additionalPhone, setAdditionalPhone] = useState<string>(
    extractLocalPhoneDigits(order.additionalPhones?.[0] || '', '+91')
  )
  const [workType, setWorkType] = useState<string>(
    order.categoryDetails?.otherWorksDetails?.workType || order.workType || ''
  )
  const [otpRequired, setOtpRequired] = useState<boolean>(
    order.categoryDetails?.otherWorksDetails?.otpRequired ?? order.otpRequired ?? true
  )
  const [yardRuleRequired, setYardRuleRequired] = useState<boolean>(
    order.yardRuleRequired ?? true
  )
  const [checklistItems, setChecklistItems] = useState<OrderCustomChecklistItem[]>(
    order.categoryDetails?.otherWorksDetails?.customChecklistConfig ||
      order.customChecklistConfig ||
      []
  )
  const [notes, setNotes] = useState<string>(order.notes || '')
  const [confirmUpdatedFare, setConfirmUpdatedFare] = useState<boolean>(false)

  const locationChanged =
    Math.abs(pickupCoord.latitude - (order.pickupLatitude || 0)) > 0.0001 ||
    Math.abs(pickupCoord.longitude - (order.pickupLongitude || 0)) > 0.0001 ||
    Math.abs(dropCoord.latitude - (order.dropLatitude || 0)) > 0.0001 ||
    Math.abs(dropCoord.longitude - (order.dropLongitude || 0)) > 0.0001

  const { data: routeEstimate, isFetching: isEstimatingFare } = useQuery({
    queryKey: [
      'order-route-estimate',
      order.id,
      pickupCoord.latitude,
      pickupCoord.longitude,
      dropCoord.latitude,
      dropCoord.longitude,
    ],
    queryFn: () =>
      orderApi.getOrderEstimate(order.id, undefined, {
        pickupLatitude: pickupCoord.latitude,
        pickupLongitude: pickupCoord.longitude,
        dropLatitude: dropCoord.latitude,
        dropLongitude: dropCoord.longitude,
      }),
    enabled: locationChanged && canViewPrices,
  })

  // Client-side validation state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const errors: Record<string, string> = {}

    if (!pickupAddress.trim()) {
      errors.pickupAddress = 'Pickup address is required'
    }

    if (!dropAddress.trim()) {
      errors.dropAddress = 'Drop destination address is required'
    }

    if (!scheduledDate) {
      errors.scheduledDate = 'Scheduled date is required'
    }

    if (!scheduledTime) {
      errors.scheduledTime = 'Scheduled time is required'
    }

    if (canEditAmount && fare && (isNaN(Number(fare)) || Number(fare) < 100)) {
      errors.fare = 'Fare must be at least ₹100'
    }

    if (locationChanged && canEditAmount && !confirmUpdatedFare) {
      errors.confirmUpdatedFare = 'Please confirm the updated fare for the changed route.'
    }

    if (contactPhone.trim()) {
      const phoneError = validatePhoneForCountry(contactPhone, countryCode, { required: false })
      if (phoneError) {
        errors.contactPhone = phoneError
      }
    }

    if (additionalPhone.trim()) {
      const extraPhoneError = validatePhoneForCountry(additionalPhone, countryCode, { required: false })
      if (extraPhoneError) {
        errors.additionalPhone = extraPhoneError
      }
    }

    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      errors.contactEmail = 'Please enter a valid email address'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    setErrorMessage(null)

    const formattedExtraPhone = additionalPhone.trim()
      ? additionalPhone.trim().startsWith('+')
        ? additionalPhone.trim()
        : `${countryCode}${additionalPhone.trim()}`
      : null

    const validChecklist = checklistItems
      .filter((item) => item.label.trim().length > 0)
      .map((item, idx) => ({
        id: item.id || `step_${idx + 1}`,
        label: item.label.trim(),
        type: item.type || 'checkbox',
        required: Boolean(item.required),
      }))

    const payload: UpdateManualOrderInput = {
      pickupAddress: pickupAddress.trim(),
      pickupLatitude: pickupCoord.latitude,
      pickupLongitude: pickupCoord.longitude,
      dropAddress: dropAddress.trim(),
      dropLatitude: dropCoord.latitude,
      dropLongitude: dropCoord.longitude,
      scheduledDate,
      scheduledTime,
      vehicleNeeded,
      gearType,
      automatic: gearType === 'AUTOMATIC',
      fuelType: isElectric ? 'ELECTRIC' : 'FUEL',
      isElectric,
      vehicleNumber: vehicleNumber.trim() || undefined,
      goodsType: order.goodsType || 'GENERAL_FREIGHT',
      cargoWeightKg: order.cargoWeightKg || 0,
      distanceKm: Number(distanceKm),
      etaMinutes: Number(etaMinutes),
      ...(canEditAmount && fare ? { amount: Number(fare), fare: Number(fare) } : {}),
      contactName: contactName.trim() || undefined,
      contactPhone: contactPhone.trim()
        ? (contactPhone.trim().startsWith('+') ? contactPhone.trim() : `${countryCode}${contactPhone.trim()}`)
        : undefined,
      contactEmail: contactEmail.trim() || null,
      additionalPhones: formattedExtraPhone ? [formattedExtraPhone] : [],
      otpRequired,
      ...(order.category === 'RETURN' ? { yardRuleRequired } : {}),
      ...(order.category === 'OTHER_WORKS'
        ? {
            workType: workType.trim() || null,
            customChecklistConfig: validChecklist,
          }
        : {}),
      notes: notes.trim() || undefined,
    }

    try {
      await updateMutation.mutateAsync({ id: order.id, payload })
      toast.edit(`Order ${order.orderCode || order.id} updated successfully`)
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to update order. Please check the inputs and try again.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pt-2">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      {/* Client & Order Identity Badge */}
      <div className="flex items-center justify-between p-3.5 bg-gray-50/80 rounded-xl border border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Client Partner</span>
            <p className="text-sm font-bold text-text">{order.companyName}</p>
          </div>
        </div>
        <div className="text-right flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-primary border border-purple-200">
              {CATEGORY_LABELS[order.category || 'DELIVERY'] || order.category}
            </span>
            <p className="text-sm font-mono font-bold text-indigo-600">{order.orderCode}</p>
          </div>
          <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Order Code</span>
        </div>
      </div>

      {/* SECTION 1: ROUTE & TIMING */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400" />
          Pickup & Delivery Route
        </h4>

        <MapLocationPicker
          pickup={{
            address: pickupAddress,
            latitude: pickupCoord.latitude,
            longitude: pickupCoord.longitude,
          }}
          drop={{
            address: dropAddress,
            latitude: dropCoord.latitude,
            longitude: dropCoord.longitude,
          }}
          onPickupChange={(loc) => {
            setPickupAddress(loc.address)
            setPickupCoord({ latitude: loc.latitude, longitude: loc.longitude })
            setConfirmUpdatedFare(false)
            clearFieldError('pickupAddress')
            clearFieldError('confirmUpdatedFare')
          }}
          onDropChange={(loc) => {
            setDropAddress(loc.address)
            setDropCoord({ latitude: loc.latitude, longitude: loc.longitude })
            setConfirmUpdatedFare(false)
            clearFieldError('dropAddress')
            clearFieldError('confirmUpdatedFare')
          }}
          pickupError={fieldErrors.pickupAddress}
          dropError={fieldErrors.dropAddress}
          pickupId="editPickupAddress"
          dropId="editDropAddress"
        />

        {/* Scheduled Date & Time */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label htmlFor="editScheduledDate" className="block text-xs font-semibold text-text mb-1.5">
              Pickup Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="editScheduledDate"
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  setScheduledDate(e.target.value)
                  clearFieldError('scheduledDate')
                }}
                className={`pl-10 ${fieldErrors.scheduledDate ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {fieldErrors.scheduledDate && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.scheduledDate}</p>
            )}
          </div>

          <div>
            <label htmlFor="editScheduledTime" className="block text-xs font-semibold text-text mb-1.5">
              Pickup Time <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="editScheduledTime"
                type="time"
                value={scheduledTime}
                onChange={(e) => {
                  setScheduledTime(e.target.value)
                  clearFieldError('scheduledTime')
                }}
                className={`pl-10 ${fieldErrors.scheduledTime ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {fieldErrors.scheduledTime && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.scheduledTime}</p>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: VEHICLE DETAILS */}
      <div className="space-y-4 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Car className="w-4 h-4 text-gray-400" />
          {order.category === 'VEHICLE_CHANGE' ? 'Primary Vehicle Details' : 'Vehicle Details'}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Select
              id="editVehicleSelect"
              label="Vehicle Type"
              required
              value={vehicleNeeded}
              onChange={(val) => {
                setVehicleNeeded(val)
                clearFieldError('vehicleNeeded')
              }}
              options={vehicleOptions}
              placeholder="Select Vehicle Type"
              error={fieldErrors.vehicleNeeded}
              leftIcon={<Car className="w-3.5 h-3.5 text-primary" />}
            />
          </div>

          <div>
            <label htmlFor="editVehicleNumber" className="block text-xs font-semibold text-text mb-1.5">
              Vehicle Number <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <Input
              id="editVehicleNumber"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
              placeholder="e.g. KL-07-AB-1234"
              className="uppercase font-mono text-xs"
            />
          </div>
        </div>

        {/* Gear and Fuel */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-semibold text-text mb-1.5">
              Gear
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setGearType('AUTOMATIC')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer ${
                  gearType === 'AUTOMATIC'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Automatic
              </button>
              <button
                type="button"
                onClick={() => setGearType('MANUAL')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer ${
                  gearType === 'MANUAL'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Manual
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text mb-1.5">
              Fuel
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setIsElectric(false)}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer ${
                  !isElectric
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Standard Fuel
              </button>
              <button
                type="button"
                onClick={() => setIsElectric(true)}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer ${
                  isElectric
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Electric (EV)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CATEGORY-SPECIFIC DETAILS */}
      <OrderCategoryEditSection
        order={order}
        workType={workType}
        onWorkTypeChange={setWorkType}
        otpRequired={otpRequired}
        onOtpRequiredChange={setOtpRequired}
        yardRuleRequired={yardRuleRequired}
        onYardRuleRequiredChange={setYardRuleRequired}
        checklistItems={checklistItems}
        onChecklistItemsChange={setChecklistItems}
      />

      {/* SECTION 3: COMMERCIAL & CONTACT */}
      <div className="space-y-4 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-gray-400" />
          Fare &amp; Contact Details
        </h4>

        <div className={`grid grid-cols-1 ${canViewPrices ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
          {canViewPrices && (
            <div>
              <label htmlFor="editFareInput" className="block text-xs font-semibold text-text mb-1.5">
                Agreed Fare (₹)
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="editFareInput"
                  type="number"
                  min="0"
                  step="any"
                  disabled={!canEditAmount}
                  value={fare}
                  onChange={(e) => {
                    setFare(e.target.value)
                    clearFieldError('fare')
                  }}
                  placeholder="e.g. 14500"
                  className={`pl-10 ${fieldErrors.fare ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
                />
              </div>
              {!canEditAmount && (
                <p className="text-[11px] text-text-muted mt-1">Only Admin or Accounts can modify fare.</p>
              )}
              {fieldErrors.fare && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.fare}</p>
              )}
            </div>
          )}

          {locationChanged && canViewPrices && (
            <div className="sm:col-span-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-900">
                  Route Changed — Confirm Updated Fare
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
                          setFare(String(routeEstimate.clientEstimate!.estimatedFare))
                          setConfirmUpdatedFare(true)
                          clearFieldError('fare')
                          clearFieldError('confirmUpdatedFare')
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
                <label className="inline-flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmUpdatedFare}
                    onChange={(e) => {
                      setConfirmUpdatedFare(e.target.checked)
                      clearFieldError('confirmUpdatedFare')
                    }}
                    className="accent-[#6F2794] w-4 h-4 cursor-pointer"
                  />
                  <span>I confirm the agreed fare (₹{fare || '—'}) for the updated route</span>
                </label>
              ) : (
                <p className="text-amber-800">
                  Route changed. An Admin or Accounts user must review/confirm the fare if needed.
                </p>
              )}

              {fieldErrors.confirmUpdatedFare && (
                <p className="text-xs text-rose-600 font-medium">{fieldErrors.confirmUpdatedFare}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="editContactName" className="block text-xs font-semibold text-text mb-1.5">
              Contact Person
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="editContactName"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Rahul Operations"
                className="pl-10"
              />
            </div>
          </div>

          <PhoneInput
            id="editContactPhone"
            label="Contact Phone"
            countryCode={countryCode}
            onCountryCodeChange={(nextCode) => {
              setCountryCode(nextCode)
              clearFieldError('contactPhone')
            }}
            value={contactPhone}
            onChange={(e) => {
              const maxDigits = getCountryPhoneRule(countryCode)?.maxDigits ?? 15
              const digits = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
              setContactPhone(digits)
              clearFieldError('contactPhone')
            }}
            error={fieldErrors.contactPhone}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="editContactEmail" className="block text-xs font-semibold text-text mb-1.5">
              Contact Email <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="editContactEmail"
                type="email"
                value={contactEmail}
                onChange={(e) => {
                  setContactEmail(e.target.value)
                  clearFieldError('contactEmail')
                }}
                placeholder="e.g. ops@partner.com"
                className={`pl-10 ${fieldErrors.contactEmail ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {fieldErrors.contactEmail && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.contactEmail}</p>
            )}
          </div>

          <div>
            <label htmlFor="editAdditionalPhone" className="block text-xs font-semibold text-text mb-1.5">
              Additional Phone <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="editAdditionalPhone"
                type="tel"
                value={additionalPhone}
                onChange={(e) => {
                  const maxDigits = getCountryPhoneRule(countryCode)?.maxDigits ?? 15
                  const digits = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
                  setAdditionalPhone(digits)
                  clearFieldError('additionalPhone')
                }}
                placeholder="e.g. 9876543210"
                className={`pl-10 ${fieldErrors.additionalPhone ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {fieldErrors.additionalPhone && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.additionalPhone}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="editOrderNotes" className="block text-xs font-semibold text-text mb-1.5">
            Operational Notes / Dispatch Instructions
          </label>
          <Textarea
            id="editOrderNotes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Specific handling guidelines, gate pass requirement, or loading dock instructions..."
            rows={2}
          />
        </div>
      </div>

      {/* Form Actions */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={updateMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          loading={updateMutation.isPending}
          className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-5"
        >
          Save Changes
        </Button>
      </div>
    </form>
  )
}

export const EditManualOrderModal: React.FC<EditManualOrderModalProps> = ({
  order,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!order) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Order Details"
      description={`Update pre-start order details for ${order.orderCode}`}
      className="max-w-2xl sm:max-w-3xl"
    >
      {isOpen && (
        <EditManualOrderForm
          key={order.id}
          order={order}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
