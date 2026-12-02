import React, { useState, useMemo } from 'react'
import { User, MapPin, Calendar, FileText, Package, ArrowRight, RotateCcw } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { getCountryPhoneRule, validatePhoneForCountry } from '@/Components/Ui/PhoneInput.constants'
import { MapLocationPicker, type LocationCoordinates } from './MapLocationPicker'
import { useB2CPackages, useCreateB2CTrip } from '../Hooks/UseB2CQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { toast } from '@/Store/UseToastStore'
import type { B2CTripType } from '../Types'

interface CreateB2CTripModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

export const CreateB2CTripModal: React.FC<CreateB2CTripModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [tripType, setTripType] = useState<B2CTripType>('ONE_WAY')
  const [packageId, setPackageId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [extraContactPhone, setExtraContactPhone] = useState('')
  const [pickupLocation, setPickupLocation] = useState<LocationCoordinates>({
    address: '',
    latitude: 0,
    longitude: 0,
  })
  const [dropLocation, setDropLocation] = useState<LocationCoordinates>({
    address: '',
    latitude: 0,
    longitude: 0,
  })
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [scheduledDatetime, setScheduledDatetime] = useState('')
  const [notes, setNotes] = useState('')

  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const { data: packages = [] } = useB2CPackages(false, { enabled: isOpen })
  const activePackages = useMemo(() => packages.filter((p) => p.isActive), [packages])
  const selectedPackage = useMemo(
    () => activePackages.find((p) => p.id === packageId) || null,
    [activePackages, packageId]
  )

  const { data: driversData } = useDrivers({ status: 'ACTIVE' }, { enabled: isOpen })
  const activeDrivers = useMemo(() => driversData?.items || [], [driversData?.items])

  const createTripMutation = useCreateB2CTrip()

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  // Handle trip type switch
  const handleTripTypeChange = (type: B2CTripType) => {
    setTripType(type)
    if (type === 'ROUND_TRIP') {
      setDropLocation({ ...pickupLocation })
      clearFieldError('dropAddress')
    }
  }

  // Sync pickup location to drop location when in ROUND_TRIP mode
  const handlePickupChange = (loc: LocationCoordinates) => {
    setPickupLocation(loc)
    clearFieldError('pickupAddress')
    if (tripType === 'ROUND_TRIP') {
      setDropLocation({ ...loc })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const errors: Record<string, string> = {}

    if (customerName.trim().length < 2) {
      errors.customerName = 'Customer name is required (min 2 chars).'
    }
    const cleanPhone = customerPhone.replace(/\D/g, '')
    const phoneValidationError = validatePhoneForCountry(cleanPhone, countryCode, { required: true })
    if (phoneValidationError) {
      errors.customerPhone = phoneValidationError
    }
    if (customerEmail.trim()) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailPattern.test(customerEmail.trim())) {
        errors.customerEmail = 'Enter a valid email address.'
      }
    }
    if (extraContactPhone.trim()) {
      const cleanExtra = extraContactPhone.replace(/\D/g, '')
      if (cleanExtra.length < 8 || cleanExtra.length > 15) {
        errors.extraContactPhone = 'Enter a valid secondary phone number.'
      }
    }
    if (pickupLocation.address.trim().length < 5) {
      errors.pickupAddress = 'Pickup address must be at least 5 characters.'
    }
    if (tripType === 'ONE_WAY' && dropLocation.address.trim().length < 5) {
      errors.dropAddress = 'Drop address is required for ONE_WAY trips (min 5 chars).'
    }
    if (!selectedDriverId) {
      errors.driverId = 'Please assign an active driver for this B2C trip.'
    }
    if (!scheduledDatetime) {
      errors.scheduledDatetime = 'Please select a scheduled start date and time.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    try {
      const formattedPhone = `${countryCode}${cleanPhone}`
      const formattedExtraPhone = extraContactPhone.trim()
        ? extraContactPhone.startsWith('+')
          ? extraContactPhone.trim()
          : `+91${extraContactPhone.replace(/\D/g, '')}`
        : undefined

      const scheduledIso = new Date(scheduledDatetime).toISOString()

      const hasPickupCoords = pickupLocation.latitude !== 0 || pickupLocation.longitude !== 0
      const effectiveDrop = tripType === 'ROUND_TRIP' ? pickupLocation : dropLocation
      const hasDropCoords = effectiveDrop.latitude !== 0 || effectiveDrop.longitude !== 0

      const trip = await createTripMutation.mutateAsync({
        tripType,
        customerName: customerName.trim(),
        customerPhone: formattedPhone,
        customerEmail: customerEmail.trim() || undefined,
        extraContactPhone: formattedExtraPhone,
        packageId: packageId || undefined,
        pickupAddress: pickupLocation.address.trim(),
        pickupLatitude: hasPickupCoords ? pickupLocation.latitude : undefined,
        pickupLongitude: hasPickupCoords ? pickupLocation.longitude : undefined,
        dropAddress: effectiveDrop.address.trim(),
        dropLatitude: hasDropCoords ? effectiveDrop.latitude : undefined,
        dropLongitude: hasDropCoords ? effectiveDrop.longitude : undefined,
        driverId: selectedDriverId,
        scheduledAt: scheduledIso,
        notes: notes.trim() || undefined,
      })

      toast.success(
        'B2C trip booked successfully. Tracking token and SMS OTP dispatched.'
      )
      const isOutsourced = activeDrivers.some(driver => driver.id === selectedDriverId && driver.driverType === 'OUTSOURCED')
      onSuccess?.(isOutsourced ? trip.id : undefined)
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to book B2C retail trip.'
      setFormError(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Book B2C Retail Trip"
      description="Create a consumer driver trip with package-based billing and customer OTP closure."
      className="max-w-3xl"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
            {formError}
          </div>
        )}

        {/* 1. Trip Type & Package Selection */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-text flex items-center gap-1.5">
              <Package className="w-4 h-4 text-primary" />
              Service Configuration
            </span>

            {/* Segmented Buttons for Trip Type */}
            <div className="inline-flex rounded-xl p-1 bg-surface border border-border">
              <button
                type="button"
                onClick={() => handleTripTypeChange('ONE_WAY')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  tripType === 'ONE_WAY'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>One Way</span>
              </button>
              <button
                type="button"
                onClick={() => handleTripTypeChange('ROUND_TRIP')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  tripType === 'ROUND_TRIP'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Round Trip</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
            <div>
              <Select
                id="b2c-package-select"
                label="B2C Rate Package (Optional)"
                value={packageId}
                onChange={(val) => setPackageId(val)}
                placeholder="Standard Retail Meter (Default)"
                options={[
                  { value: '', label: 'Standard Retail Meter (Default Base)' },
                  ...activePackages.map((pkg) => ({
                    value: pkg.id,
                    label: `${pkg.name} — ₹${pkg.fixedPrice} (${pkg.includedKm} km incl.)`,
                  })),
                ]}
              />
            </div>

            {selectedPackage && (
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl flex flex-col justify-center">
                <span className="text-[10px] font-bold text-primary uppercase">
                  Selected Package Terms
                </span>
                <p className="font-bold text-text text-xs mt-0.5">
                  ₹{selectedPackage.fixedPrice} base for {selectedPackage.includedKm} km
                </p>
                <span className="text-[11px] text-text-muted font-mono mt-0.5">
                  ₹{selectedPackage.extraKmRate}/km extra •{' '}
                  {selectedPackage.includedWaitingMinutes
                    ? `${selectedPackage.includedWaitingMinutes} min waiting incl.`
                    : 'Standard waiting'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 2. Customer Identification */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              Customer Contact Details
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="b2c-customer-name" className="text-xs font-semibold text-text block mb-1">
                Customer Full Name <span className="text-rose-500">*</span>
              </label>
              <Input
                id="b2c-customer-name"
                placeholder="e.g. Anjali Menon"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value)
                  clearFieldError('customerName')
                }}
                error={fieldErrors.customerName}
                required
              />
            </div>

            <div>
              <PhoneInput
                id="b2c-customer-phone"
                label="Customer Phone Number"
                required
                countryCode={countryCode}
                onCountryCodeChange={(nextCode) => {
                  setCountryCode(nextCode)
                  clearFieldError('customerPhone')
                }}
                value={customerPhone}
                onChange={(e) => {
                  const maxDigits = getCountryPhoneRule(countryCode)?.maxDigits ?? 15
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
                  setCustomerPhone(cleaned)
                  clearFieldError('customerPhone')
                }}
                error={fieldErrors.customerPhone}
              />
            </div>

            <div>
              <label htmlFor="b2c-customer-email" className="text-xs font-semibold text-text block mb-1">
                Customer Email (Optional)
              </label>
              <Input
                id="b2c-customer-email"
                type="email"
                placeholder="e.g. anjali@example.com"
                value={customerEmail}
                onChange={(e) => {
                  setCustomerEmail(e.target.value)
                  clearFieldError('customerEmail')
                }}
                error={fieldErrors.customerEmail}
              />
            </div>

            <div>
              <label htmlFor="b2c-extra-phone" className="text-xs font-semibold text-text block mb-1">
                Alternate Contact Phone (Optional)
              </label>
              <Input
                id="b2c-extra-phone"
                type="tel"
                placeholder="e.g. +919847009988"
                value={extraContactPhone}
                onChange={(e) => {
                  setExtraContactPhone(e.target.value)
                  clearFieldError('extraContactPhone')
                }}
                error={fieldErrors.extraContactPhone}
              />
            </div>
          </div>
        </div>

        {/* 3. Pickup & Destination Routes (Google Maps / Location Picker) */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              Route Details
            </h3>
          </div>

          <MapLocationPicker
            pickup={pickupLocation}
            drop={dropLocation}
            onPickupChange={handlePickupChange}
            onDropChange={(loc) => {
              setDropLocation(loc)
              clearFieldError('dropAddress')
            }}
            pickupError={fieldErrors.pickupAddress}
            dropError={fieldErrors.dropAddress}
            pickupId="b2c-pickup-address"
            dropId="b2c-drop-address"
            pickupLabel="Pickup Address"
            dropLabel="Destination Drop Address"
            dropRequired={tripType === 'ONE_WAY'}
            dropDisabled={tripType === 'ROUND_TRIP'}
            dropDisabledBadge="Returns to Pickup Point"
            dropPlaceholder={
              tripType === 'ROUND_TRIP'
                ? 'Synced to Pickup Location for Round Trip'
                : 'Click to search or pin on map...'
            }
          />
        </div>

        {/* 4. Driver Assignment & Schedule */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              Driver Assignment & Schedule
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <Select
                id="b2c-driver-assign"
                label="Assigned Driver *"
                value={selectedDriverId}
                onChange={(val) => {
                  setSelectedDriverId(val)
                  clearFieldError('driverId')
                }}
                placeholder="Select an active driver..."
                options={[
                  { value: '', label: 'Select an active driver...' },
                  ...activeDrivers.map((d) => ({
                    value: d.id,
                    label: `${d.driverCode} - ${d.fullName} (${d.driverType || 'Driver'}) • ${
                      d.isOnline ? 'Online' : 'Offline'
                    }`,
                    badge: d.isOnline ? 'Online' : 'Offline',
                  })),
                ]}
                leftIcon={<User className="w-3.5 h-3.5 text-primary" />}
                error={fieldErrors.driverId}
              />
            </div>

            <div>
              <label htmlFor="b2c-scheduled-time" className="text-xs font-semibold text-text block mb-1">
                Scheduled Date & Time <span className="text-rose-500">*</span>
              </label>
              <Input
                id="b2c-scheduled-time"
                type="datetime-local"
                value={scheduledDatetime}
                onChange={(e) => {
                  setScheduledDatetime(e.target.value)
                  clearFieldError('scheduledDatetime')
                }}
                error={fieldErrors.scheduledDatetime}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="b2c-trip-notes" className="text-xs font-semibold text-text block mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-text-muted" />
                Special Dispatch Notes (Optional)
              </label>
              <Input
                id="b2c-trip-notes"
                placeholder="e.g. Call customer 15 minutes before arrival; handle elderly luggage"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-primary hover:bg-primary-dark text-white font-semibold px-5"
            disabled={createTripMutation.isPending}
          >
            {createTripMutation.isPending ? 'Booking Trip...' : 'Book B2C Trip'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
