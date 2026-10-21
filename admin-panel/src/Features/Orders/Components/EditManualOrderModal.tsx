import React, { useState, useEffect } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useUpdateOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { Building2, MapPin, Calendar, Clock, User, Phone, Truck, IndianRupee } from 'lucide-react'
import type { Order, UpdateManualOrderInput } from '@/Features/Orders/Types/Index'

interface EditManualOrderModalProps {
  order: Order | null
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

export const EditManualOrderModal: React.FC<EditManualOrderModalProps> = ({
  order,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const updateMutation = useUpdateOrder()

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

  useEffect(() => {
    if (order && isOpen) {
      setPickupAddress(order.pickupAddress || '')
      setDropAddress(order.dropAddress || '')
      setVehicleNeeded(order.vehicleNeeded || 'SUV_MUV')
      setGearType((order.gearType as any) || (order.automatic ? 'AUTOMATIC' : 'MANUAL'))
      setIsElectric(Boolean(order.fuelType === 'ELECTRIC' || order.isElectric))
      setVehicleNumber(order.vehicleNumber || '')
      setGoodsType(order.goodsType || 'ELECTRONICS')
      setCargoWeightKg(order.cargoWeightKg || 1200)
      setDistanceKm(order.distanceKm || 18.5)
      setEtaMinutes(order.etaMinutes || 45)
      setScheduledDate(order.scheduledDate || '')
      setScheduledTime(order.scheduledTime || '10:00')
      setFare(order.fare != null ? String(order.fare) : '')
      setContactName(order.contactName || '')
      setContactPhone(order.contactPhone || '')
      setNotes(order.notes || '')
      setFieldErrors({})
      setErrorMessage(null)
    }
  }, [order, isOpen])

  if (!order) return null

  // Security guard: Only manual phone/WhatsApp orders can be edited by operations admins
  const isManualOrder = order.source === 'PHONE_WHATSAPP'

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

    if (!isManualOrder) {
      setErrorMessage('Portal orders are managed by B2B corporate clients and cannot be edited by operations admins.')
      return
    }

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

    if (!cargoWeightKg || Number(cargoWeightKg) <= 0) {
      errors.cargoWeightKg = 'Valid weight greater than 0 kg is required'
    }

    if (fare && (isNaN(Number(fare)) || Number(fare) < 0)) {
      errors.fare = 'Fare must be a positive number'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setErrorMessage(null)

    const payload: UpdateManualOrderInput = {
      pickupAddress: pickupAddress.trim(),
      dropAddress: dropAddress.trim(),
      scheduledDate,
      scheduledTime,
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
      fare: fare ? Number(fare) : null,
      amount: fare ? Number(fare) : null,
      contactName: contactName.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      notes: notes.trim() || undefined,
    }

    try {
      await updateMutation.mutateAsync({ id: order.id, payload })
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to update order. Please check the inputs and try again.'))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Phone / WhatsApp Order"
      description={`Update order details for ${order.orderCode}`}
      className="max-w-2xl sm:max-w-3xl"
    >
      {!isManualOrder ? (
        <div className="space-y-4 py-4">
          <Alert variant="error">
            This order was created directly through the B2B Corporate Portal. Portal orders cannot be modified by operations admins.
          </Alert>
          <div className="flex justify-end pt-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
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
            <div className="text-right">
              <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Order Code</span>
              <p className="text-sm font-mono font-bold text-indigo-600">{order.orderCode}</p>
            </div>
          </div>

          {/* SECTION 1: ROUTE & TIMING */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <MapPin className="w-4 h-4 text-gray-400" />
              Pickup & Delivery Route
            </h4>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label htmlFor="editPickupAddress" className="block text-xs font-semibold text-text mb-1.5">
                  Pickup Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="editPickupAddress"
                    value={pickupAddress}
                    onChange={(e) => {
                      setPickupAddress(e.target.value)
                      clearFieldError('pickupAddress')
                    }}
                    placeholder="e.g. Cochin Cargo Complex, Kakkanad"
                    className={`pl-10 ${fieldErrors.pickupAddress ? 'border-rose-400 ring-1 ring-rose-400' : ''}`}
                  />
                </div>
                {fieldErrors.pickupAddress && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.pickupAddress}</p>
                )}
              </div>

              <div>
                <label htmlFor="editDropAddress" className="block text-xs font-semibold text-text mb-1.5">
                  Drop Destination <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="editDropAddress"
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

          {/* SECTION 2: VEHICLE & CARGO DETAILS */}
          <div className="space-y-4 pt-2 border-t border-border">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <Truck className="w-4 h-4 text-gray-400" />
              Vehicle & Goods Details
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="editVehicleSelect" className="block text-xs font-semibold text-text mb-1.5">
                  Vehicle Type <span className="text-rose-500">*</span>
                </label>
                <select
                  id="editVehicleSelect"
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
                <label htmlFor="editGoodsSelect" className="block text-xs font-semibold text-text mb-1.5">
                  Item Category <span className="text-rose-500">*</span>
                </label>
                <select
                  id="editGoodsSelect"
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
                <label htmlFor="editCargoWeight" className="block text-xs font-semibold text-text mb-1.5">
                  Weight (kg) <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="editCargoWeight"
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

            {/* Vehicle Number, Gear, and Fuel */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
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

          {/* SECTION 3: COMMERCIAL & CONTACT */}
          <div className="space-y-4 pt-2 border-t border-border">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-gray-400" />
              Fare & Contact Details
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                    step="100"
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

              <div>
                <label htmlFor="editContactPhone" className="block text-xs font-semibold text-text mb-1.5">
                  Contact Phone
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="editContactPhone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="pl-10"
                  />
                </div>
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
      )}
    </Modal>
  )
}
