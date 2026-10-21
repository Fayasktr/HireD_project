import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useCreateManualOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { Phone, Building2, MapPin, Calendar, Clock, User, Truck, IndianRupee } from 'lucide-react'
import type { CreateManualOrderInput } from '@/Features/Orders/Types/Index'

interface CreateManualOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const VEHICLE_OPTIONS = [
  { value: 'SUV_MUV', label: 'SUV / MUV' },
  { value: 'LUXURY_PREMIUM', label: 'Luxury / Premium' },
  { value: 'HATCHBACK_COMPACT', label: 'Hatchback / Compact' },
  { value: 'SEDAN', label: 'Sedan' },
]

const GOODS_OPTIONS = [
  { value: 'ELECTRONICS', label: 'Electronics & IT Hardware' },
  { value: 'FMCG_PACKAGED', label: 'FMCG & Packaged Goods' },
  { value: 'PHARMACEUTICALS', label: 'Pharmaceuticals & Medical' },
  { value: 'AUTOMOTIVE_PARTS', label: 'Automotive & Heavy Spares' },
  { value: 'INDUSTRIAL_PIPES', label: 'Industrial Construction Materials' },
  { value: 'PERISHABLES', label: 'Cold-chain / Perishables' },
  { value: 'GENERAL_FREIGHT', label: 'General Commercial Freight' },
]

export const CreateManualOrderModal: React.FC<CreateManualOrderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const createMutation = useCreateManualOrder()
  const { data: companiesData } = useCompanies({ limit: 100 })
  const companies = companiesData?.items || []

  const [companyId, setCompanyId] = useState<string>('')
  const [pickupAddress, setPickupAddress] = useState<string>('')
  const [dropAddress, setDropAddress] = useState<string>('')
  const [vehicleNeeded, setVehicleNeeded] = useState<string>('SUV_MUV')
  const [gearType, setGearType] = useState<'AUTOMATIC' | 'MANUAL'>('AUTOMATIC')
  const [isElectric, setIsElectric] = useState<boolean>(false)
  const [vehicleNumber, setVehicleNumber] = useState<string>('')
  const [goodsType, setGoodsType] = useState<string>('ELECTRONICS')
  const [cargoWeightKg, setCargoWeightKg] = useState<number | string>(1200)
  const [distanceKm, setDistanceKm] = useState<number | string>(18.5)
  const [etaMinutes, setEtaMinutes] = useState<number | string>(45)
  const [scheduledDate, setScheduledDate] = useState<string>('')
  const [scheduledTime, setScheduledTime] = useState<string>('10:00')
  const [fare, setFare] = useState<string>('')
  const [contactName, setContactName] = useState<string>('')
  const [contactPhone, setContactPhone] = useState<string>('')
  const [notes, setNotes] = useState<string>('')

  // Client-side validation state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  React.useEffect(() => {
    if (isOpen) {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      setScheduledDate(tomorrow.toISOString().split('T')[0])
      setCompanyId(companies[0]?.id || '')
      setPickupAddress('')
      setDropAddress('')
      setVehicleNeeded('SUV_MUV')
      setGearType('AUTOMATIC')
      setIsElectric(false)
      setVehicleNumber('')
      setGoodsType('ELECTRONICS')
      setCargoWeightKg(1200)
      setDistanceKm(18.5)
      setEtaMinutes(45)
      setScheduledTime('10:00')
      setFare('')
      setContactName('')
      setContactPhone('')
      setNotes('')
      setFieldErrors({})
      setErrorMessage(null)
    }
  }, [isOpen, companies])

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

    if (!companyId) {
      errors.companyId = 'Please select a client company.'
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

    if (!goodsType) {
      errors.goodsType = 'Please select a goods category.'
    }

    const weightNum = Number(cargoWeightKg)
    if (!cargoWeightKg || isNaN(weightNum) || weightNum <= 0) {
      errors.cargoWeightKg = 'Please enter a valid weight in kg.'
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

    if (contactPhone.trim() && !/^[6-9]\d{9}$/.test(contactPhone.trim())) {
      errors.contactPhone = 'Please provide a valid 10-digit Indian mobile number.'
    }

    if (fare.trim()) {
      const fareNum = Number(fare)
      if (isNaN(fareNum) || fareNum <= 0) {
        errors.fare = 'Price must be a valid positive number.'
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setErrorMessage('Please fill in all required fields accurately.')
      return
    }

    setFieldErrors({})
    setErrorMessage(null)

    try {
      const parsedFare = fare.trim() ? Number(fare) : null

      const payload: CreateManualOrderInput = {
        companyId,
        source: 'PHONE_WHATSAPP',
        pickupAddress: pickupAddress.trim(),
        pickupLatitude: 10.0084,
        pickupLongitude: 76.3639,
        dropAddress: dropAddress.trim(),
        dropLatitude: 10.0538,
        dropLongitude: 76.3218,
        vehicleNeeded,
        gearType,
        automatic: gearType === 'AUTOMATIC',
        fuelType: isElectric ? 'ELECTRIC' : 'FUEL',
        isElectric,
        vehicleNumber: vehicleNumber.trim() || undefined,
        goodsType,
        cargoWeightKg: Number(cargoWeightKg),
        distanceKm: Number(distanceKm),
        etaMinutes: Number(etaMinutes),
        scheduledDate,
        scheduledTime,
        fare: parsedFare,
        amount: parsedFare,
        contactName: contactName.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      }

      await createMutation.mutateAsync(payload)
      onClose()
      onSuccess?.()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to create phone order.'))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Phone Order"
      description="Enter order details received via phone call or WhatsApp message."
      className="max-w-2xl sm:max-w-3xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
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

          <div>
            <label htmlFor="companySelect" className="block text-xs font-semibold text-text mb-1.5">
              Client Company <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="companySelect"
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value)
                  clearFieldError('companyId')
                }}
                className={`w-full bg-surface border rounded-xl pl-10 pr-4 py-2.5 text-sm text-text font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors cursor-pointer ${
                  fieldErrors.companyId ? 'border-rose-400 ring-1 ring-rose-400' : 'border-border'
                }`}
              >
                <option value="" disabled>Select Client Company</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.status === 'SUSPENDED' ? '(SUSPENDED)' : ''}
                  </option>
                ))}
              </select>
            </div>
            {fieldErrors.companyId && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.companyId}</p>
            )}
          </div>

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

            <div>
              <label htmlFor="callerPhone" className="block text-xs font-semibold text-text mb-1.5">
                Contact Mobile (10 Digits)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="callerPhone"
                  type="tel"
                  maxLength={10}
                  value={contactPhone}
                  onChange={(e) => {
                    setContactPhone(e.target.value.replace(/\D/g, ''))
                    clearFieldError('contactPhone')
                  }}
                  placeholder="9876543210"
                  className={`pl-10 ${fieldErrors.contactPhone ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
                />
              </div>
              {fieldErrors.contactPhone && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.contactPhone}</p>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 2: PICKUP & DROP LOCATIONS */}
        <div className="space-y-4 pt-2 border-t border-border">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <MapPin className="w-4 h-4 text-gray-400" />
            Pickup & Drop Locations
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pickupAddr" className="block text-xs font-semibold text-text mb-1.5">
                Pickup Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-indigo-500 absolute left-3.5 top-3.5 pointer-events-none" />
                <Input
                  id="pickupAddr"
                  value={pickupAddress}
                  onChange={(e) => {
                    setPickupAddress(e.target.value)
                    clearFieldError('pickupAddress')
                  }}
                  placeholder="e.g. Infopark Cargo Gate 2, Kakkanad"
                  className={`pl-10 ${fieldErrors.pickupAddress ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
                />
              </div>
              {fieldErrors.pickupAddress && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.pickupAddress}</p>
              )}
            </div>

            <div>
              <label htmlFor="dropAddr" className="block text-xs font-semibold text-text mb-1.5">
                Drop Destination <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-emerald-500 absolute left-3.5 top-3.5 pointer-events-none" />
                <Input
                  id="dropAddr"
                  value={dropAddress}
                  onChange={(e) => {
                    setDropAddress(e.target.value)
                    clearFieldError('dropAddress')
                  }}
                  placeholder="e.g. Lulu Logistics Hub, Kalamassery"
                  className={`pl-10 ${fieldErrors.dropAddress ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
                />
              </div>
              {fieldErrors.dropAddress && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.dropAddress}</p>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: VEHICLE & GOODS DETAILS */}
        <div className="space-y-4 pt-2 border-t border-border">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <Truck className="w-4 h-4 text-gray-400" />
            Vehicle & Goods Details
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="vehicleSelect" className="block text-xs font-semibold text-text mb-1.5">
                Vehicle Type <span className="text-rose-500">*</span>
              </label>
              <select
                id="vehicleSelect"
                value={vehicleNeeded}
                onChange={(e) => {
                  setVehicleNeeded(e.target.value)
                  clearFieldError('vehicleNeeded')
                }}
                className={`w-full bg-surface border rounded-xl px-3.5 py-2.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors cursor-pointer ${
                  fieldErrors.vehicleNeeded ? 'border-rose-400 ring-1 ring-rose-400' : 'border-border'
                }`}
              >
                {VEHICLE_OPTIONS.map((v) => (
                  <option key={v.value} value={v.value}>{v.label}</option>
                ))}
              </select>
              {fieldErrors.vehicleNeeded && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.vehicleNeeded}</p>
              )}
            </div>

            <div>
              <label htmlFor="goodsSelect" className="block text-xs font-semibold text-text mb-1.5">
                Item Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="goodsSelect"
                value={goodsType}
                onChange={(e) => {
                  setGoodsType(e.target.value)
                  clearFieldError('goodsType')
                }}
                className={`w-full bg-surface border rounded-xl px-3.5 py-2.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors cursor-pointer ${
                  fieldErrors.goodsType ? 'border-rose-400 ring-1 ring-rose-400' : 'border-border'
                }`}
              >
                {GOODS_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
              {fieldErrors.goodsType && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.goodsType}</p>
              )}
            </div>

            <div>
              <label htmlFor="cargoWeight" className="block text-xs font-semibold text-text mb-1.5">
                Weight (kg) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="cargoWeight"
                type="number"
                min="1"
                value={cargoWeightKg}
                onChange={(e) => {
                  setCargoWeightKg(e.target.value)
                  clearFieldError('cargoWeightKg')
                }}
                placeholder="e.g. 1200"
                className={fieldErrors.cargoWeightKg ? 'border-rose-400 ring-1 ring-rose-400' : ''}
              />
              {fieldErrors.cargoWeightKg && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.cargoWeightKg}</p>
              )}
            </div>
          </div>

          {/* Vehicle Number, Gear (Automatic/Manual), and Fuel Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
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
                Scheduled Time <span className="text-rose-500">*</span>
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
            <div>
              <label htmlFor="agreedFare" className="block text-xs font-semibold text-text mb-1.5">
                Agreed Price (₹) <span className="text-[11px] font-normal text-text-muted lowercase">(optional)</span>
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
            placeholder="e.g. Fragile cargo, deliver before 5:00 PM."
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
    </Modal>
  )
}
