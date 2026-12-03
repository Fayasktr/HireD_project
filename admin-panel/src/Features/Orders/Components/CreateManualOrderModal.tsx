import React, { useState, useMemo } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { getCountryPhoneRule, validatePhoneForCountry } from '@/Components/Ui/PhoneInput.constants'
import { Alert } from '@/Components/Ui/Alert'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { useCreateManualOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Phone, Building2, MapPin, Calendar, Clock, User, Car, IndianRupee } from 'lucide-react'
import { MapLocationPicker } from '@/Features/Trips/Components/MapLocationPicker'
import type { CreateManualOrderInput } from '@/Features/Orders/Types'
import type { Company } from '@/Features/B2B/Types'

interface CreateManualOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface CreateManualOrderFormProps {
  companies: Company[]
  onClose: () => void
  onSuccess?: () => void
}

const VEHICLE_OPTIONS = [
  { value: 'Car', label: 'Car' },
  { value: 'Van', label: 'Van' },
  { value: 'Pickup', label: 'Pickup' },
  { value: 'Traveller', label: 'Traveller' },
]

const getTomorrowString = () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
  }).format(tomorrow)
}

const CreateManualOrderForm: React.FC<CreateManualOrderFormProps> = ({
  companies,
  onClose,
  onSuccess,
}) => {
  const createMutation = useCreateManualOrder()

  const { hasRole, admin } = usePermission()
  const isOperations = hasRole('OPERATIONS_EXECUTIVE') && Boolean(admin)
  const { data: regions } = useRegionsQuery({ isActive: true, limit: 100 })
  const [pickupRegionId, setPickupRegionId] = useState('')
  const assignedRegions = regions?.items?.filter((region) => admin?.regionIds?.includes(region.id)) ?? []
  const selectedRegionId = pickupRegionId || (assignedRegions.length === 1 ? assignedRegions[0].id : '')
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const availableCompanies = companies.filter((company) =>
    company.regionIds?.includes(selectedRegionId) || company.regions?.some((region) => region.id === selectedRegionId),
  )
  const companyId = isOperations
    ? (availableCompanies.some((company) => company.id === selectedCompanyId) ? selectedCompanyId : '')
    : companies[0]?.id || ''

  const [clientName, setClientName] = useState<string>('')
  const [pickupCoord, setPickupCoord] = useState<{ latitude: number; longitude: number }>({ latitude: 0, longitude: 0 })
  const [dropCoord, setDropCoord] = useState<{ latitude: number; longitude: number }>({ latitude: 0, longitude: 0 })

  const [pickupAddress, setPickupAddress] = useState<string>('')
  const [dropAddress, setDropAddress] = useState<string>('')
  const [vehicleNeeded, setVehicleNeeded] = useState<string>('Car')
  const [category, setCategory] = useState<'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'>('DELIVERY')
  const [gearType, setGearType] = useState<'AUTOMATIC' | 'MANUAL'>('AUTOMATIC')
  const [isElectric, setIsElectric] = useState<boolean>(false)
  const [vehicleNumber, setVehicleNumber] = useState<string>('')
  const [distanceKm, setDistanceKm] = useState<number | string>(0)
  const [etaMinutes, setEtaMinutes] = useState<number | string>(0)
  const [scheduledDate, setScheduledDate] = useState<string>(getTomorrowString)
  const [scheduledTime, setScheduledTime] = useState<string>('10:00')
  const [fare, setFare] = useState<string>('')
  const [contactName, setContactName] = useState<string>('')
  const [contactPhone, setContactPhone] = useState<string>('')
  const [countryCode, setCountryCode] = useState<string>('+91')
  const [notes, setNotes] = useState<string>('')

  // Client-side validation state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Helper to compute road distance and ETA between pickup and destination coordinates
  const calculateDistanceAndEta = (
    pickup: { latitude: number; longitude: number },
    drop: { latitude: number; longitude: number }
  ) => {
    if (!pickup.latitude || !pickup.longitude || !drop.latitude || !drop.longitude) return null
    if (pickup.latitude === drop.latitude && pickup.longitude === drop.longitude) return null
    const R = 6371
    const toRad = (deg: number) => (deg * Math.PI) / 180
    const dLat = toRad(drop.latitude - pickup.latitude)
    const dLon = toRad(drop.longitude - pickup.longitude)
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(pickup.latitude)) *
        Math.cos(toRad(drop.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const dist = Math.max(1, Math.round(R * c * 1.25 * 10) / 10)
    const eta = Math.max(10, Math.round(dist * 2.1 + 6))
    return { distance: dist, eta }
  }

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

    // Custom Client-Side Validation
    const errors: Record<string, string> = {}

    if (isOperations && !companyId) {
      errors.companyId = 'Select a company that operates in the pickup region.'
    } else if (!clientName.trim() && !companyId) {
      errors.companyId = 'Please enter a client or company name.'
    }

    if (!pickupAddress.trim() || pickupAddress.trim().length < 5) {
      errors.pickupAddress = 'Pickup address is required (at least 5 characters).'
    }

    if (!dropAddress.trim() || dropAddress.trim().length < 5) {
      errors.dropAddress = 'Drop destination address is required (at least 5 characters).'
    }

    if (!vehicleNeeded) {
      errors.vehicleNeeded = 'Please select a vehicle type.'
    }

    const distNum = Number(distanceKm)
    if (!distanceKm || isNaN(distNum) || distNum <= 0) {
      errors.distanceKm = 'Please enter a valid distance in km.'
    }

    const etaNum = Number(etaMinutes)
    if (!etaMinutes || isNaN(etaNum) || etaNum <= 0) {
      errors.etaMinutes = 'Please enter a valid duration in minutes.'
    }

    if (!scheduledDate) {
      errors.scheduledDate = 'Please select a scheduled date.'
    }

    if (!scheduledTime) {
      errors.scheduledTime = 'Please select a scheduled time.'
    }

    if (contactPhone.trim()) {
      const phoneError = validatePhoneForCountry(contactPhone, countryCode, { required: false })
      if (phoneError) {
        errors.contactPhone = phoneError
      }
    }

    if (isOperations && !selectedRegionId) errors.pickupRegionId = 'Select a pickup region.'

    if (!isOperations && fare.trim()) {
      const fareNum = Number(fare)
      if (isNaN(fareNum) || fareNum <= 0) {
        errors.fare = 'Price must be a valid positive number.'
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setErrorMessage('Please fill in all required fields accurately.')
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    setFieldErrors({})
    setErrorMessage(null)

    try {
      const parsedFare = fare.trim() ? Number(fare) : null

      let finalDistance = Number(distanceKm)
      let finalEta = Number(etaMinutes)
      if ((!finalDistance || !finalEta) && pickupCoord.latitude && dropCoord.latitude) {
        const computed = calculateDistanceAndEta(pickupCoord, dropCoord)
        if (computed) {
          if (!finalDistance) finalDistance = computed.distance
          if (!finalEta) finalEta = computed.eta
        }
      }

      const payload: CreateManualOrderInput = {
        companyId,
        pickupRegionId: selectedRegionId || undefined,
        source: 'PHONE_WHATSAPP',
        pickupAddress: pickupAddress.trim(),
        pickupLatitude: pickupCoord.latitude,
        pickupLongitude: pickupCoord.longitude,
        dropAddress: dropAddress.trim(),
        dropLatitude: dropCoord.latitude,
        dropLongitude: dropCoord.longitude,
        vehicleNeeded,
        gearType,
        automatic: gearType === 'AUTOMATIC',
        fuelType: isElectric ? 'ELECTRIC' : 'FUEL',
        isElectric,
        vehicleNumber: vehicleNumber.trim() || undefined,
        goodsType: 'GENERAL_FREIGHT',
        cargoWeightKg: 0,
        distance: finalDistance,
        distanceKm: finalDistance,
        eta: finalEta,
        etaMinutes: finalEta,
        scheduledDate,
        scheduledTime,
        fare: isOperations ? undefined : parsedFare,
        amount: isOperations ? undefined : parsedFare,
        contactName: contactName.trim() || undefined,
        contactPhone: contactPhone.trim()
          ? (contactPhone.trim().startsWith('+') ? contactPhone.trim() : `${countryCode}${contactPhone.trim()}`)
          : undefined,
        category,
        notes: notes.trim() || undefined,
      }

      await createMutation.mutateAsync(payload)
      toast.success('Manual phone/WhatsApp order created successfully')
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create phone order.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {isOperations && (
        <Select
          id="pickupRegion"
          label="Pickup region"
          required
          value={selectedRegionId}
          onChange={setPickupRegionId}
          options={assignedRegions.map((region) => ({ value: region.id, label: region.name }))}
          error={fieldErrors.pickupRegionId}
          placeholder="Select a pickup region"
        />
      )}
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center gap-3 text-xs text-emerald-950">
        <Phone className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>This order will be registered as a <strong>Phone / WhatsApp</strong> booking.</span>
      </div>

      {/* SECTION 1: CLIENT & CALLER INFORMATION */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Building2 className="w-4 h-4 text-gray-400" />
          Client & Contact Information
        </h4>

        {isOperations ? (
          <Select
            id="companySelect"
            label="Client company"
            required
            value={companyId}
            onChange={setSelectedCompanyId}
            options={availableCompanies.map((company) => ({ value: company.id, label: company.name }))}
            error={fieldErrors.companyId}
            placeholder={selectedRegionId ? 'Select a company' : 'Select the pickup region first'}
          />
        ) : (
        <div>
          <label htmlFor="companySelect" className="block text-xs font-semibold text-text mb-1.5">
            Client Company / Customer Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="companySelect"
              type="text"
              placeholder="e.g. Kochi Seafood Exporters / Walk-in Customer"
              value={clientName}
              onChange={(e) => {
                setClientName(e.target.value)
                clearFieldError('companyId')
              }}
              className={`pl-10 ${fieldErrors.companyId ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
            />
          </div>
          {fieldErrors.companyId && (
            <p className="text-xs text-rose-600 mt-1">{fieldErrors.companyId}</p>
          )}
        </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="callerName" className="block text-xs font-semibold text-text mb-1.5">
              Contact Person Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="callerName"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Anand Verma"
                className="pl-10"
              />
            </div>
          </div>

          <PhoneInput
            id="callerPhone"
            label="Contact Mobile"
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
      </div>

      {/* SECTION 2: PICKUP & DROP LOCATIONS */}
      <div className="space-y-4 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400" />
          Pickup & Drop Locations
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
            const newPickup = { latitude: loc.latitude, longitude: loc.longitude }
            setPickupCoord(newPickup)
            clearFieldError('pickupAddress')
            const computed = calculateDistanceAndEta(newPickup, dropCoord)
            if (computed) {
              setDistanceKm(computed.distance)
              setEtaMinutes(computed.eta)
              clearFieldError('distanceKm')
            }
          }}
          onDropChange={(loc) => {
            setDropAddress(loc.address)
            const newDrop = { latitude: loc.latitude, longitude: loc.longitude }
            setDropCoord(newDrop)
            clearFieldError('dropAddress')
            const computed = calculateDistanceAndEta(pickupCoord, newDrop)
            if (computed) {
              setDistanceKm(computed.distance)
              setEtaMinutes(computed.eta)
              clearFieldError('distanceKm')
            }
          }}
          pickupError={fieldErrors.pickupAddress}
          dropError={fieldErrors.dropAddress}
          pickupId="pickupAddr"
          dropId="dropAddr"
        />
      </div>

      {/* SECTION 3: VEHICLE DETAILS */}
      <div className="space-y-4 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Car className="w-4 h-4 text-gray-400" />
          Vehicle Details
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Select
              id="orderCategorySelect"
              label="B2B Trip Category"
              value={category}
              onChange={(val) => setCategory(val as 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS')}
              options={[
                { value: 'DELIVERY', label: 'Delivery (Yard to Destination)' },
                { value: 'RETURN', label: 'Return (Collection to Yard)' },
                { value: 'VEHICLE_CHANGE', label: 'Vehicle Change (Exchange Handover)' },
                { value: 'OTHER_WORKS', label: 'Other Works (Custom Maintenance/Service)' },
              ]}
            />
          </div>

          <div>
            <Select
              id="vehicleSelect"
              label="Vehicle Type"
              required
              value={vehicleNeeded}
              onChange={(val) => {
                setVehicleNeeded(val)
                clearFieldError('vehicleNeeded')
              }}
              options={VEHICLE_OPTIONS}
              placeholder="Select Vehicle Type"
              error={fieldErrors.vehicleNeeded}
              leftIcon={<Car className="w-3.5 h-3.5 text-primary" />}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          <div>
            <label htmlFor="vehicleNumberInput" className="block text-xs font-semibold text-text mb-1.5">
              Vehicle Number <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <Input
              id="vehicleNumberInput"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
              placeholder="e.g. KL-07-AB-1234"
              className="uppercase font-mono text-xs"
            />
          </div>
        </div>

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

      {/* SECTION 4: SCHEDULE & PRICING */}
      <div className="space-y-4 pt-2 border-t border-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Calendar className="w-4 h-4 text-gray-400" />
          Schedule & Pricing
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="schedDate" className="block text-xs font-semibold text-text mb-1.5">
              Scheduled Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="schedDate"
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
            <label htmlFor="schedTime" className="block text-xs font-semibold text-text mb-1.5">
              Trip Start Time <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="schedTime"
                type="time"
                value={scheduledTime}
                onChange={(e) => {
                  setScheduledTime(e.target.value)
                  clearFieldError('scheduledTime')
                }}
                className={`pl-10 ${fieldErrors.scheduledTime ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {scheduledTime && /^\d{2}:\d{2}/.test(scheduledTime) && (
              <p className="text-[11px] text-primary font-medium mt-1">
                Driver can report from{' '}
                {(() => {
                  const [hh, mm] = scheduledTime.split(':').map(Number)
                  const total = (hh * 60 + mm - 60 + 1440) % 1440
                  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
                })()}{' '}
                (up to 1 hr before trip start)
              </p>
            )}
            {fieldErrors.scheduledTime && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.scheduledTime}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="distance" className="block text-xs font-semibold text-text mb-1.5">
              Distance (km) <span className="text-rose-500">*</span>
            </label>
            <Input
              id="distance"
              type="number"
              step="0.5"
              min="0.5"
              value={distanceKm}
              onChange={(e) => {
                setDistanceKm(e.target.value)
                clearFieldError('distanceKm')
              }}
              className={fieldErrors.distanceKm ? 'border-rose-400 ring-1 ring-rose-400' : ''}
            />
            {fieldErrors.distanceKm && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.distanceKm}</p>
            )}
          </div>

          <div>
            <label htmlFor="eta" className="block text-xs font-semibold text-text mb-1.5">
              Duration (mins) <span className="text-rose-500">*</span>
            </label>
            <Input
              id="eta"
              type="number"
              step="5"
              min="5"
              value={etaMinutes}
              onChange={(e) => {
                setEtaMinutes(e.target.value)
                clearFieldError('etaMinutes')
              }}
              className={fieldErrors.etaMinutes ? 'border-rose-400 ring-1 ring-rose-400' : ''}
            />
            {fieldErrors.etaMinutes && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.etaMinutes}</p>
            )}
          </div>

          {/* AGREED PRICE / AMOUNT FIELD */}
          {!isOperations && (
          <div>
            <label htmlFor="agreedFare" className="block text-xs font-semibold text-text mb-1.5">
              Agreed Price (â‚¹) <span className="text-[11px] font-normal text-text-muted lowercase">(optional)</span>
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="agreedFare"
                type="number"
                min="0"
                value={fare}
                onChange={(e) => {
                  setFare(e.target.value)
                  clearFieldError('fare')
                }}
                placeholder="e.g. 14500"
                className={`pl-10 ${fieldErrors.fare ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
              />
            </div>
            {fieldErrors.fare && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.fare}</p>
            )}
          </div>
          )}
        </div>
      </div>

      {/* SECTION 5: SPECIAL INSTRUCTIONS */}
      <div className="space-y-2 pt-2 border-t border-border">
        <label htmlFor="specialNotes" className="block text-xs font-bold uppercase tracking-wider text-text-muted">
          Special Instructions / Handling Notes
        </label>
        <Textarea
          id="specialNotes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. VIP guest pickup, ensure vehicle is clean and air-conditioned."
          rows={2}
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={createMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2.5 rounded-xl cursor-pointer"
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? 'Creating Order...' : 'Create Order'}
        </Button>
      </div>
    </form>
  )
}

export const CreateManualOrderModal: React.FC<CreateManualOrderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { data: companiesData } = useCompanies({ limit: 100 })
  const companies = useMemo(() => companiesData?.items || [], [companiesData?.items])

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Phone Order"
      description="Enter order details received via phone call or WhatsApp message."
      className="max-w-2xl sm:max-w-3xl"
    >
      {isOpen && (
        <CreateManualOrderForm
          companies={companies}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
