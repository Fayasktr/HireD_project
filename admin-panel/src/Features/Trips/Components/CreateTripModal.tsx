import React, { useState, useMemo } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { Alert } from '@/Components/Ui/Alert'
import { MapLocationPicker } from './MapLocationPicker'
import { useCreateTrip } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { filterEligibleDrivers, normalizeVehicleCategory } from '../Utils/DriverEligibility'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { MapPin, User, Car } from 'lucide-react'
import type { VehicleRequirementType, TripCategory } from '../Types'

interface CreateTripModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const VEHICLE_TYPE_OPTIONS: { value: VehicleRequirementType; label: string }[] = [
  { value: 'Car', label: 'Car' },
  { value: 'Van', label: 'Van' },
  { value: 'Pickup', label: 'Pickup' },
  { value: 'Traveller', label: 'Traveller' },
]

// Default nearby coordinates for Kerala/Kochi operational region (Marine Drive / Kakkanad)
// Input fields remain completely empty as required
const DEFAULT_PICKUP_LOCATION = {
  address: '',
  latitude: 9.9816,
  longitude: 76.2755,
}

const DEFAULT_DROP_LOCATION = {
  address: '',
  latitude: 10.0104,
  longitude: 76.3639,
}

export const CreateTripModal: React.FC<CreateTripModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  // Form State - Empty defaults (no prefilled values in input fields)
  const [clientName, setClientName] = useState('')
  const [contactPersonName, setContactPersonName] = useState('')
  const [contactPersonPhone, setContactPersonPhone] = useState('')
  const [countryCode, setCountryCode] = useState('+91')

  const [pickupLocation, setPickupLocation] = useState(DEFAULT_PICKUP_LOCATION)
  const [dropLocation, setDropLocation] = useState(DEFAULT_DROP_LOCATION)

  // Vehicle Details: Vehicle Type, Vehicle Name, Vehicle Number, Transmission (Manual / Automatic)
  const [vehicleType, setVehicleType] = useState<VehicleRequirementType | ''>('')
  const [vehicleName, setVehicleName] = useState('')
  const [vehicleNumber, setVehicleNumber] = useState('')
  const [transmission, setTransmission] = useState<'MANUAL' | 'AUTOMATIC'>('MANUAL')
  const [scheduledDatetime, setScheduledDatetime] = useState('')

  const [tripAmount, setTripAmount] = useState<number | ''>('')
  const [driverSplitPercent, setDriverSplitPercent] = useState<number | ''>('')
  const [selectedDriverId, setSelectedDriverId] = useState<string>('')
  const [outsourcedAmount, setOutsourcedAmount] = useState<number | ''>('')
  const [category, setCategory] = useState<TripCategory>('DELIVERY')
  const [otpRequired, setOtpRequired] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const createTripMutation = useCreateTrip()
  const { data: driversData } = useDrivers({ status: 'ACTIVE' }, { enabled: isOpen })
  const activeDrivers = useMemo(() => driversData?.items || [], [driversData?.items])

  // Derive broad category from selected vehicleType or vehicleName fallback for driver matching
  const derivedVehicleType = useMemo<VehicleRequirementType>(() => {
    if (vehicleType) return vehicleType as VehicleRequirementType
    const category = normalizeVehicleCategory(vehicleName)
    if (category === 'Traveller' || category === 'Pickup' || category === 'Van') {
      return category
    }
    return 'Car'
  }, [vehicleType, vehicleName])

  // Filter drivers matching required vehicle and schedule window
  const eligibleDrivers = useMemo(() => {
    return filterEligibleDrivers(activeDrivers, {
      scheduledDatetime,
      vehicleType: derivedVehicleType,
    })
  }, [activeDrivers, scheduledDatetime, derivedVehicleType])

  if (!isOpen) return null

  // Computed Financials
  const numericAmount = typeof tripAmount === 'number' ? tripAmount : 0
  const numericSplit = typeof driverSplitPercent === 'number' ? driverSplitPercent : 0
  const driverShare = Number(((numericAmount * numericSplit) / 100).toFixed(2))
  const companyShare = Number((numericAmount - driverShare).toFixed(2))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const errors: Record<string, string> = {}
    const trimmedClient = clientName.trim()
    if (!trimmedClient) {
      errors.clientName = 'Please enter the client or company name.'
    } else if (trimmedClient.length < 2) {
      errors.clientName = 'Client name must be at least 2 characters.'
    }

    const cleanedPhone = contactPersonPhone.replace(/\D/g, '').slice(0, 10)
    if (!cleanedPhone) {
      errors.contactPhone = 'Contact phone number is required.'
    } else if (cleanedPhone.length !== 10) {
      errors.contactPhone = 'Phone number must be exactly 10 digits.'
    } else if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      errors.contactPhone = 'Please enter a valid 10-digit Indian phone number starting with 6, 7, 8, or 9.'
    }

    if (!pickupLocation.address.trim()) {
      errors.pickupAddress = 'Pickup location address is required.'
    } else if (pickupLocation.address.trim().length < 5) {
      errors.pickupAddress = 'Pickup location must be at least 5 characters.'
    }

    if (!dropLocation.address.trim()) {
      errors.dropAddress = 'Destination address is required.'
    } else if (dropLocation.address.trim().length < 5) {
      errors.dropAddress = 'Destination must be at least 5 characters.'
    }

    if (!vehicleType) {
      errors.vehicleType = 'Please select a vehicle type.'
    }

    const trimmedVehicleName = vehicleName.trim()
    if (!trimmedVehicleName) {
      errors.vehicleName = 'Please enter the vehicle name.'
    }

    if (!scheduledDatetime) {
      errors.scheduledDatetime = 'Scheduled pickup time is required.'
    }

    if (tripAmount === '' || Number(tripAmount) <= 0) {
      errors.tripAmount = 'Trip fare amount must be greater than zero.'
    }

    if (
      driverSplitPercent === '' ||
      Number(driverSplitPercent) < 0 ||
      Number(driverSplitPercent) > 100
    ) {
      errors.driverSplitPercent = 'Driver split must be between 0% and 100%.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    setFieldErrors({})

    const finalPhone = cleanedPhone.startsWith('+') ? cleanedPhone : `${countryCode}${cleanedPhone}`

    try {
      await createTripMutation.mutateAsync({
        clientName: trimmedClient,
        contactPersonName: contactPersonName.trim() || trimmedClient,
        contactPersonPhone: finalPhone,
        pickupAddress: pickupLocation.address.trim(),
        pickupLatitude: pickupLocation.latitude,
        pickupLongitude: pickupLocation.longitude,
        dropAddress: dropLocation.address.trim(),
        dropLatitude: dropLocation.latitude,
        dropLongitude: dropLocation.longitude,
        scheduledDatetime: new Date(scheduledDatetime).toISOString(),
        vehicleType: (vehicleType as VehicleRequirementType) || derivedVehicleType || 'Car',
        vehicleName: trimmedVehicleName,
        vehicleNumber: vehicleNumber.trim() ? vehicleNumber.trim().toUpperCase() : undefined,
        transmission,
        tripAmount: Number(tripAmount),
        driverSplitPercent: Number(driverSplitPercent),
        driverId: selectedDriverId || undefined,
        outsourcedAmount: outsourcedAmount !== '' ? Number(outsourcedAmount) : undefined,
        category,
        otpRequired,
      })

      toast.success('Trip created and dispatched successfully')
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create and dispatch trip.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Trip Dispatch"
      description="Direct operational trip intake for walk-in, phone, or WhatsApp clients"
      className="max-w-4xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {/* 1. Client & Contact Information (Direct Intake) */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              1. Client & Contact Information (Direct Intake)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label htmlFor="client-name" className="text-xs font-semibold text-text block mb-1">
                Client / Company Name <span className="text-rose-500">*</span>
              </label>
              <Input
                id="client-name"
                type="text"
                required
                placeholder="e.g. Kochi Seafood Exporters / Individual Client"
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value)
                  clearFieldError('clientName')
                }}
                error={fieldErrors.clientName}
              />
            </div>

            <div className="sm:col-span-5">
              <PhoneInput
                id="contact-phone"
                label="Contact Phone Number"
                required
                countryCode={countryCode}
                countryCodeWidth="w-20"
                onCountryCodeChange={setCountryCode}
                maxLength={10}
                placeholder="10-digit mobile (e.g. 9847112233)"
                value={contactPersonPhone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10)
                  setContactPersonPhone(cleaned)
                  clearFieldError('contactPhone')
                }}
                error={fieldErrors.contactPhone}
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="contact-person" className="text-xs font-semibold text-text block mb-1">
                Contact Person Name
              </label>
              <Input
                id="contact-person"
                type="text"
                placeholder="e.g. Faizal Rahman"
                value={contactPersonName}
                onChange={(e) => setContactPersonName(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 2. Interactive Map Location Picker (Pickup & Destination) */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              2. Route & Location Pinning
            </h3>
          </div>

          <MapLocationPicker
            pickup={pickupLocation}
            drop={dropLocation}
            onPickupChange={(loc) => {
              setPickupLocation(loc)
              clearFieldError('pickupAddress')
            }}
            onDropChange={(loc) => {
              setDropLocation(loc)
              clearFieldError('dropAddress')
            }}
            pickupError={fieldErrors.pickupAddress}
            dropError={fieldErrors.dropAddress}
            pickupId="pickup-address"
            dropId="drop-address"
          />
        </div>

        {/* 3. Vehicle Details, Schedule & Commercials */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              3. Vehicle Details, Schedule & Commercials
            </h3>
          </div>

          {/* B2B Trip Category (FR-801 to FR-804) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <Select
                id="trip-category"
                label="B2B Trip Category"
                value={category}
                onChange={(val) => {
                  const cat = val as TripCategory
                  setCategory(cat)
                  if (cat !== 'OTHER_WORKS') setOtpRequired(true)
                }}
                options={[
                  { value: 'DELIVERY', label: 'Delivery (Yard to Destination)' },
                  { value: 'RETURN', label: 'Return (Collection to Yard)' },
                  { value: 'VEHICLE_CHANGE', label: 'Vehicle Change (Exchange Handover)' },
                  { value: 'OTHER_WORKS', label: 'Other Works (Custom Maintenance/Service)' },
                ]}
              />
            </div>

            {category === 'OTHER_WORKS' ? (
              <div className="flex items-center gap-2 pt-5">
                <input
                  id="otp-required-toggle"
                  type="checkbox"
                  checked={otpRequired}
                  onChange={(e) => setOtpRequired(e.target.checked)}
                  className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4"
                />
                <label htmlFor="otp-required-toggle" className="text-xs text-text cursor-pointer select-none">
                  <strong>OTP Closure Required:</strong> Require consignee drop OTP (FR-804)
                </label>
              </div>
            ) : (
              <div className="text-[11px] text-text-muted pt-5">
                {category === 'RETURN' && 'ETA applies to collection point. Yard arrival records drop.'}
                {category === 'VEHICLE_CHANGE' && 'Handover checklist and key exchange required.'}
                {category === 'DELIVERY' && 'Standard yard-to-destination freight trip.'}
              </div>
            )}
          </div>

          {/* Vehicle Details: Type Dropdown, Name, Number, Transmission */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            <div>
              <Select
                id="vehicle-type"
                label="Vehicle Type"
                required
                value={vehicleType}
                onChange={(val) => {
                  setVehicleType(val as VehicleRequirementType)
                  clearFieldError('vehicleType')
                }}
                options={VEHICLE_TYPE_OPTIONS}
                placeholder="Select Vehicle Type"
                error={fieldErrors.vehicleType}
                leftIcon={<Car className="w-3.5 h-3.5 text-primary" />}
              />
            </div>

            <div>
              <label htmlFor="vehicle-name" className="text-xs font-semibold text-text block mb-1">
                Vehicle Name <span className="text-rose-500">*</span>
              </label>
              <Input
                id="vehicle-name"
                type="text"
                required
                placeholder="e.g. Innova Crysta / Swift Dzire"
                value={vehicleName}
                onChange={(e) => {
                  setVehicleName(e.target.value)
                  clearFieldError('vehicleName')
                }}
                error={fieldErrors.vehicleName}
              />
            </div>

            <div>
              <label htmlFor="vehicle-number" className="text-xs font-semibold text-text block mb-1">
                Vehicle Number
              </label>
              <Input
                id="vehicle-number"
                type="text"
                placeholder="e.g. KL-07-AB-1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                className="uppercase font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text block mb-1">
                Transmission <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200 h-10 items-center">
                <button
                  type="button"
                  onClick={() => setTransmission('MANUAL')}
                  className={`h-8 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer flex items-center justify-center ${
                    transmission === 'MANUAL'
                      ? 'bg-white text-primary shadow-2xs'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => setTransmission('AUTOMATIC')}
                  className={`h-8 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer flex items-center justify-center ${
                    transmission === 'AUTOMATIC'
                      ? 'bg-white text-primary shadow-2xs'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Automatic
                </button>
              </div>
            </div>
          </div>

          {/* Schedule & Agreed Fare */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-200">
            <div>
              <label htmlFor="scheduled-time" className="text-xs font-semibold text-text block mb-1">
                Scheduled Pickup Time <span className="text-rose-500">*</span>
              </label>
              <Input
                id="scheduled-time"
                type="datetime-local"
                required
                value={scheduledDatetime}
                onChange={(e) => {
                  setScheduledDatetime(e.target.value)
                  clearFieldError('scheduledDatetime')
                }}
                error={fieldErrors.scheduledDatetime}
              />
            </div>

            <div>
              <label htmlFor="trip-fare" className="text-xs font-semibold text-text block mb-1">
                Agreed Fare (₹ INR) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="trip-fare"
                type="number"
                min="1"
                step="50"
                required
                placeholder="e.g. 2400"
                value={tripAmount}
                onChange={(e) => {
                  const val = e.target.value === '' ? '' : Number(e.target.value)
                  setTripAmount(val)
                  clearFieldError('tripAmount')
                }}
                error={fieldErrors.tripAmount}
              />
            </div>
          </div>

          {/* Revenue Split & Driver Allocation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-200">
            <div>
              <label htmlFor="driver-split" className="text-xs font-semibold text-text block mb-1">
                Driver Payout Split % <span className="text-rose-500">*</span>
              </label>
              <Input
                id="driver-split"
                type="number"
                min="0"
                max="100"
                required
                placeholder="e.g. 70"
                value={driverSplitPercent}
                onChange={(e) => {
                  const val = e.target.value === '' ? '' : Number(e.target.value)
                  setDriverSplitPercent(val)
                  clearFieldError('driverSplitPercent')
                }}
                error={fieldErrors.driverSplitPercent}
              />
              <span className="text-[10px] text-text-muted mt-1 block">
                Platform retains: {typeof driverSplitPercent === 'number' ? 100 - driverSplitPercent : 0}%
              </span>
            </div>

            <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 flex flex-col justify-center text-xs">
              <span className="text-[10px] font-bold text-text-muted uppercase">Revenue Share Breakdown</span>
              <p className="font-bold text-text mt-1">
                Driver: <span className="text-emerald-700">₹{driverShare.toLocaleString('en-IN')}</span> • Platform: <span className="text-primary">₹{companyShare.toLocaleString('en-IN')}</span>
              </p>
            </div>

            <div>
              <Select
                id="driver-assign"
                label="Driver Assignment (Optional)"
                value={selectedDriverId}
                onChange={(val) => setSelectedDriverId(val)}
                placeholder="Leave Unassigned (Dispatch Later)"
                options={[
                  { value: '', label: 'Leave Unassigned (Dispatch Later)' },
                  ...eligibleDrivers.map((d) => ({
                    value: d.id,
                    label: `${d.driverCode} - ${d.fullName} (${d.vehicleType || 'Vehicle'} • ${d.vehicleNumber || 'No plate'}) • ${d.isOnline ? 'Online' : 'Offline'}`,
                    badge: d.isOnline ? 'Online' : 'Offline',
                  })),
                ]}
                leftIcon={<User className="w-3.5 h-3.5 text-primary" />}
              />
              {eligibleDrivers.length === 0 && (
                <span className="text-[10px] text-amber-700 mt-1 block">
                  No drivers currently available for {derivedVehicleType} at this scheduled slot.
                </span>
              )}

              {/* Outsourced Share configuration if outsourced driver selected */}
              {(() => {
                const selDriver = eligibleDrivers.find((d) => d.id === selectedDriverId)
                if (selDriver?.driverType !== 'OUTSOURCED') return null

                return (
                  <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
                    <label className="text-[11px] font-semibold text-amber-900 block">
                      Outsourced Agreed Share (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={10}
                      value={outsourcedAmount}
                      onChange={(e) =>
                        setOutsourcedAmount(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      placeholder="e.g. 800"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                    {Number(outsourcedAmount) > 1000 && (
                      <span className="text-[10px] text-amber-800 font-medium block">
                        Amounts above ₹1,000 will be held for Lead/Head review.
                      </span>
                    )}
                  </div>
                )
              })()}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={createTripMutation.isPending}
            className="bg-primary hover:bg-primary-dark text-white font-semibold px-6 py-2.5 rounded-xl cursor-pointer shadow-xs"
          >
            {createTripMutation.isPending ? 'Creating Trip...' : 'Create Trip & Dispatch'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
