import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Alert } from '@/Components/Ui/Alert'
import { MapLocationPicker } from './MapLocationPicker'
import { useCreateTrip } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { MapPin, User, Car } from 'lucide-react'
import type { VehicleRequirementType } from '../Types'

interface CreateTripModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const CreateTripModal: React.FC<CreateTripModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  // Form State
  const [clientName, setClientName] = useState('')
  const [contactPersonName, setContactPersonName] = useState('')
  const [contactPersonPhone, setContactPersonPhone] = useState('')
  const [billingReference, setBillingReference] = useState('')

  const [pickupLocation, setPickupLocation] = useState({
    address: 'Willingdon Island Wharf 4, Kochi Port',
    latitude: 9.9658,
    longitude: 76.2731,
  })

  const [dropLocation, setDropLocation] = useState({
    address: 'Cochin International Airport Cargo Terminal, Nedumbassery',
    latitude: 10.1518,
    longitude: 76.4019,
  })

  const [vehicleType, setVehicleType] = useState<VehicleRequirementType>('SUV_XL')
  const [scheduledDatetime, setScheduledDatetime] = useState(() => {
    const d = new Date(Date.now() + 2 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 16)
  })

  const [tripAmount, setTripAmount] = useState<number>(2400)
  const [driverSplitPercent, setDriverSplitPercent] = useState<number>(70)
  const [selectedDriverId, setSelectedDriverId] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const createTripMutation = useCreateTrip()
  const { data: driversData } = useDrivers({ status: 'ACTIVE' })
  const activeDrivers = driversData?.items || []

  if (!isOpen) return null

  // Computed Financials
  const driverShare = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2))
  const companyShare = Number((tripAmount - driverShare).toFixed(2))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!clientName.trim()) {
      setErrorMessage('Please enter the client or company name.')
      return
    }

    if (!contactPersonPhone.trim() || !/^\d{10}$/.test(contactPersonPhone.replace(/\D/g, ''))) {
      setErrorMessage('Please enter a valid 10-digit Indian phone number.')
      return
    }

    if (!pickupLocation.address.trim() || !dropLocation.address.trim()) {
      setErrorMessage('Both pickup and dropoff addresses are required.')
      return
    }

    if (tripAmount <= 0) {
      setErrorMessage('Trip fare amount must be greater than zero.')
      return
    }

    try {
      await createTripMutation.mutateAsync({
        clientName: clientName.trim(),
        contactPersonName: contactPersonName.trim() || clientName.trim(),
        contactPersonPhone: contactPersonPhone.trim(),
        billingReference: billingReference.trim() || undefined,
        pickupAddress: pickupLocation.address,
        pickupLatitude: pickupLocation.latitude,
        pickupLongitude: pickupLocation.longitude,
        dropAddress: dropLocation.address,
        dropLatitude: dropLocation.latitude,
        dropLongitude: dropLocation.longitude,
        scheduledDatetime: new Date(scheduledDatetime).toISOString(),
        vehicleType,
        tripAmount,
        driverSplitPercent,
        driverId: selectedDriverId || undefined,
      })

      onSuccess?.()
      onClose()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to create and dispatch trip.'))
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
      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {/* 1. Client & Shipper Information (Free-form Text Inputs) */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              1. Client & Contact Information (Direct Intake)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="client-name" className="text-xs font-semibold text-text block mb-1">
                Client / Company Name <span className="text-rose-500">*</span>
              </label>
              <Input
                id="client-name"
                type="text"
                required
                placeholder="e.g. Kochi Seafood Exporters / Individual Client"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="text-xs font-semibold text-text block mb-1">
                Contact Phone Number <span className="text-rose-500">*</span>
              </label>
              <Input
                id="contact-phone"
                type="tel"
                required
                placeholder="10-digit mobile (e.g. 9847112233)"
                value={contactPersonPhone}
                onChange={(e) => setContactPersonPhone(e.target.value)}
              />
            </div>

            <div>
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

            <div>
              <label htmlFor="billing-ref" className="text-xs font-semibold text-text block mb-1">
                Billing / GSTIN Reference (Optional)
              </label>
              <Input
                id="billing-ref"
                type="text"
                placeholder="e.g. 32AABCF1234F1Z5 or Cash on Delivery"
                value={billingReference}
                onChange={(e) => setBillingReference(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 2. Interactive Map Location Picker (Pickup & Drop) */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              2. Route & Location Pinning (Pickup & Drop)
            </h3>
          </div>

          <MapLocationPicker
            pickup={pickupLocation}
            drop={dropLocation}
            onPickupChange={setPickupLocation}
            onDropChange={setDropLocation}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="pickup-address" className="text-xs font-semibold text-text block mb-1">
                Pickup Address & Specific Instructions <span className="text-rose-500">*</span>
              </label>
              <Input
                id="pickup-address"
                type="text"
                required
                value={pickupLocation.address}
                onChange={(e) => setPickupLocation({ ...pickupLocation, address: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="drop-address" className="text-xs font-semibold text-text block mb-1">
                Dropoff Address & Specific Instructions <span className="text-rose-500">*</span>
              </label>
              <Input
                id="drop-address"
                type="text"
                required
                value={dropLocation.address}
                onChange={(e) => setDropLocation({ ...dropLocation, address: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* 3. Vehicle Specifications, Schedule & Commercials */}
        <div className="p-4 bg-gray-50/70 border border-border rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-text">
              3. Vehicle Class, Schedule & Commercial Split
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="vehicle-type" className="text-xs font-semibold text-text block mb-1">
                Vehicle Class Required <span className="text-rose-500">*</span>
              </label>
              <select
                id="vehicle-type"
                className="w-full h-10 px-3 text-xs bg-surface border border-border rounded-xl text-text font-medium focus:outline-hidden focus:border-primary"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleRequirementType)}
              >
                <option value="HATCHBACK">HATCHBACK (Compact)</option>
                <option value="SEDAN">SEDAN (Executive)</option>
                <option value="SUV_XL">SUV_XL (Innova / 6-7 Seater)</option>
                <option value="VAN">VAN (Commercial Freight)</option>
                <option value="TRAVELLER">TRAVELLER (12-17 Seater)</option>
                <option value="LUXURY">LUXURY (Mercedes / Audi)</option>
              </select>
            </div>

            <div>
              <label htmlFor="scheduled-time" className="text-xs font-semibold text-text block mb-1">
                Scheduled Pickup Time <span className="text-rose-500">*</span>
              </label>
              <Input
                id="scheduled-time"
                type="datetime-local"
                required
                value={scheduledDatetime}
                onChange={(e) => setScheduledDatetime(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="trip-fare" className="text-xs font-semibold text-text block mb-1">
                Agreed Fare (₹ INR) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="trip-fare"
                type="number"
                min="100"
                step="50"
                required
                value={tripAmount}
                onChange={(e) => setTripAmount(Number(e.target.value))}
              />
            </div>
          </div>

          {/* Revenue Split & Driver Allocation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-200">
            <div>
              <label htmlFor="driver-split" className="text-xs font-semibold text-text block mb-1">
                Driver Payout Split %
              </label>
              <Input
                id="driver-split"
                type="number"
                min="0"
                max="100"
                value={driverSplitPercent}
                onChange={(e) => setDriverSplitPercent(Number(e.target.value))}
              />
              <span className="text-[10px] text-text-muted mt-1 block">
                Platform retains: {100 - driverSplitPercent}%
              </span>
            </div>

            <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 flex flex-col justify-center text-xs">
              <span className="text-[10px] font-bold text-text-muted uppercase">Revenue Share Breakdown</span>
              <p className="font-bold text-text mt-1">
                Driver: <span className="text-emerald-700">₹{driverShare.toLocaleString('en-IN')}</span> • Platform: <span className="text-primary">₹{companyShare.toLocaleString('en-IN')}</span>
              </p>
            </div>

            <div>
              <label htmlFor="driver-assign" className="text-xs font-semibold text-text block mb-1">
                Driver Assignment (Optional)
              </label>
              <select
                id="driver-assign"
                className="w-full h-10 px-3 text-xs bg-surface border border-border rounded-xl text-text font-medium focus:outline-hidden focus:border-primary"
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
              >
                <option value="">Leave Unassigned (Dispatch Later)</option>
                {activeDrivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.driverCode} - {d.fullName} ({d.vehicleType || 'SUV_XL'})
                  </option>
                ))}
              </select>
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
