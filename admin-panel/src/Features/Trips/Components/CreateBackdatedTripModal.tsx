import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Select } from '@/Components/Ui/Select'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { getCountryPhoneRule, validatePhoneForCountry } from '@/Components/Ui/PhoneInput.constants'
import { Alert } from '@/Components/Ui/Alert'
import { useCreateBackdatedTrip } from '../Hooks/UseTripQueries'
import { useDrivers } from '@/Features/Drivers/Hooks/UseDriverQueries'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { ShieldAlert, Gauge } from 'lucide-react'
import type { TripCategory } from '../Types'

interface CreateBackdatedTripModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

const CATEGORY_OPTIONS: { value: TripCategory; label: string }[] = [
  { value: 'DELIVERY', label: 'Delivery (Yard to Destination)' },
  { value: 'RETURN', label: 'Return (Collection to Yard)' },
  { value: 'VEHICLE_CHANGE', label: 'Vehicle Change (Exchange Handover)' },
  { value: 'OTHER_WORKS', label: 'Other Works (Custom Maintenance/Service)' },
]

export const CreateBackdatedTripModal: React.FC<CreateBackdatedTripModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [scheduledAt, setScheduledAt] = useState(() => {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'short',
      timeStyle: 'short',
      hourCycle: 'h23',
    })
      .format(new Date())
      .replace(' ', 'T')
  })
  const [clientName, setClientName] = useState('')
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [contactPersonName, setContactPersonName] = useState('')
  const [contactPersonPhone, setContactPersonPhone] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [pickupAddress, setPickupAddress] = useState('')
  const [dropAddress, setDropAddress] = useState('')
  const [vehicleNeeded, setVehicleNeeded] = useState('Car')
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [startOdo, setStartOdo] = useState<number | ''>('')
  const [endOdo, setEndOdo] = useState<number | ''>('')
  const [justification, setJustification] = useState('')
  const [tripAmount, setTripAmount] = useState<number | ''>('')
  const [category, setCategory] = useState<TripCategory>('DELIVERY')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const { admin, hasRole } = usePermission()
  const isOperations = Boolean(admin) && hasRole('OPERATIONS_EXECUTIVE')
  const { data: regions } = useRegionsQuery({ limit: 100, isActive: true })
  const [pickupRegionId, setPickupRegionId] = useState('')
  const assignedRegions = regions?.items?.filter((region) => admin?.regionIds?.includes(region.id)) ?? []
  const selectedRegionId = pickupRegionId || (assignedRegions.length === 1 ? assignedRegions[0].id : '')

  const createBackdatedMutation = useCreateBackdatedTrip()
  const { data: driversData } = useDrivers({ status: 'ACTIVE' }, { enabled: isOpen })
  const { data: companiesData } = useCompanies({ limit: 100 }, { enabled: isOpen })

  const activeDrivers = driversData?.items || []
  const companies = companiesData?.items || []

  if (!isOpen) return null

  const clearError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const computedDistance =
    typeof startOdo === 'number' && typeof endOdo === 'number' && endOdo > startOdo
      ? endOdo - startOdo
      : 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const errors: Record<string, string> = {}
    if (isOperations && !selectedRegionId) errors.pickupRegionId = 'Select a pickup region.'
    const scheduledDateObj = new Date(scheduledAt)
    if (isNaN(scheduledDateObj.getTime())) {
      errors.scheduledAt = 'Please select a valid scheduled datetime.'
    }

    if (!selectedDriverId) {
      errors.driverId = 'Please select the driver who executed the offline trip.'
    }
    if (!clientName.trim() || clientName.trim().length < 2) {
      errors.clientName = 'Client name is required (min 2 characters).'
    }
    const maxDigits = getCountryPhoneRule(countryCode)?.maxDigits ?? 15
    const cleanPhone = contactPersonPhone.replace(/\D/g, '').slice(0, maxDigits)
    const phoneValidationError = !cleanPhone
      ? countryCode === '+91'
        ? 'Valid 10-digit contact phone number is required.'
        : 'Contact phone number is required.'
      : validatePhoneForCountry(cleanPhone, countryCode, { required: true })
    if (phoneValidationError) {
      errors.contactPhone = phoneValidationError
    }
    if (!pickupAddress.trim() || pickupAddress.trim().length < 5) {
      errors.pickupAddress = 'Pickup address must be at least 5 characters.'
    }
    if (!dropAddress.trim() || dropAddress.trim().length < 5) {
      errors.dropAddress = 'Drop address must be at least 5 characters.'
    }
    if (typeof startOdo !== 'number' || startOdo < 0) {
      errors.startOdo = 'Start odometer reading must be >= 0.'
    }
    if (typeof endOdo !== 'number' || endOdo <= (typeof startOdo === 'number' ? startOdo : 0)) {
      errors.endOdo = 'End odometer reading must be greater than start odometer reading.'
    }
    if (!justification.trim() || justification.trim().length < 10) {
      errors.justification = 'Mandatory audit justification is required (minimum 10 characters).'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})

    const finalPhone = cleanPhone.startsWith('+') ? cleanPhone : `${countryCode}${cleanPhone}`

    try {
      const trip = await createBackdatedMutation.mutateAsync({
        scheduledAt: scheduledDateObj.toISOString(),
        driverId: selectedDriverId,
        clientName: clientName.trim(),
        companyId: selectedCompanyId || null,
        contactPersonName: contactPersonName.trim() || clientName.trim(),
        contactPersonPhone: finalPhone,
        pickupAddress: pickupAddress.trim(),
        dropAddress: dropAddress.trim(),
        pickupLatitude: 9.9816,
        pickupLongitude: 76.2755,
        dropLatitude: 10.0104,
        dropLongitude: 76.3639,
        vehicleNeeded: vehicleNeeded.trim() || 'Car',
        startOdometerReading: Number(startOdo),
        endOdometerReading: Number(endOdo),
        justification: justification.trim(),
        evidencePhotos: [],
        pickupRegionId: selectedRegionId || undefined,
        tripAmount: !isOperations && tripAmount !== '' ? Number(tripAmount) : 0,
        category,
      })

      toast.success('Offline trip logged and queued for second-admin verification')
      const isOutsourced = activeDrivers.some(driver => driver.id === selectedDriverId && driver.driverType === 'OUTSOURCED')
      onSuccess?.(isOutsourced ? trip.id : undefined)
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to log offline trip.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Log Back-Dated (Offline) Trip"
      description="Record manual physical trip sheets with odometer proof; queued for second-admin approval"
      className="max-w-3xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {isOperations && (
          <Select
            id="offlinePickupRegion"
            label="Pickup region"
            required
            value={selectedRegionId}
            onChange={setPickupRegionId}
            options={assignedRegions.map((region) => ({ value: region.id, label: region.name }))}
            error={fieldErrors.pickupRegionId}
          />
        )}
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Maker-Checker Governance:</strong> Back-dated trips cannot record live GPS tracking. Manual odometer readings and audit reason are mandatory. The trip will be held in <strong>Pending Verification</strong> until reviewed by a second authorized administrator.
          </div>
        </div>

        {/* Schedule & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="backdated-scheduled-at" className="text-xs font-semibold text-text block mb-1">
              Historical Execution Date & Time <span className="text-rose-500">*</span>
            </label>
            <Input
              id="backdated-scheduled-at"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => {
                setScheduledAt(e.target.value)
                clearError('scheduledAt')
              }}
              error={fieldErrors.scheduledAt}
            />
            <span className="text-[10px] text-text-muted mt-0.5 block">Can be past or future</span>
          </div>

          <div>
            <Select
              id="backdated-category"
              label="B2B Trip Category"
              value={category}
              onChange={(val) => setCategory(val as TripCategory)}
              options={CATEGORY_OPTIONS}
            />
          </div>
        </div>

        {/* Client & Driver */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="backdated-client-name" className="text-xs font-semibold text-text block mb-1">
              Client / Company Name <span className="text-rose-500">*</span>
            </label>
            <Input
              id="backdated-client-name"
              type="text"
              required
              placeholder="e.g. Acme Fleet Logistics"
              value={clientName}
              onChange={(e) => {
                setClientName(e.target.value)
                clearError('clientName')
              }}
              error={fieldErrors.clientName}
            />
          </div>

          <div>
            <Select
              id="backdated-company-id"
              label="Linked B2B Partner (Optional)"
              value={selectedCompanyId}
              onChange={(val) => {
                setSelectedCompanyId(val)
                const matched = companies.find((c) => c.id === val)
                if (matched && !clientName) setClientName(matched.name)
              }}
              options={[
                { value: '', label: 'Ad-hoc Client (Not linked to B2B Partner)' },
                ...companies.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
        </div>

        {/* Contact Phone & Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <PhoneInput
              id="backdated-contact-phone"
              label="Contact Phone Number"
              required
              countryCode={countryCode}
              onCountryCodeChange={(nextCode) => {
                setCountryCode(nextCode)
                clearError('contactPhone')
              }}
              placeholder={countryCode === '+91' ? '10-digit number' : undefined}
              value={contactPersonPhone}
              onChange={(e) => {
                const maxDigits = getCountryPhoneRule(countryCode)?.maxDigits ?? 15
                const cleaned = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
                setContactPersonPhone(cleaned)
                clearError('contactPhone')
              }}
              error={fieldErrors.contactPhone}
            />
          </div>

          <div>
            <label htmlFor="backdated-contact-name" className="text-xs font-semibold text-text block mb-1">
              Contact Person Name
            </label>
            <Input
              id="backdated-contact-name"
              type="text"
              placeholder="e.g. Anand Menon"
              value={contactPersonName}
              onChange={(e) => setContactPersonName(e.target.value)}
            />
          </div>
        </div>

        {/* Pickup & Drop Addresses */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="backdated-pickup-address" className="text-xs font-semibold text-text block mb-1">
              Pickup Address <span className="text-rose-500">*</span>
            </label>
            <Input
              id="backdated-pickup-address"
              type="text"
              required
              placeholder="Enter complete pickup yard/location"
              value={pickupAddress}
              onChange={(e) => {
                setPickupAddress(e.target.value)
                clearError('pickupAddress')
              }}
              error={fieldErrors.pickupAddress}
            />
          </div>

          <div>
            <label htmlFor="backdated-drop-address" className="text-xs font-semibold text-text block mb-1">
              Drop Address <span className="text-rose-500">*</span>
            </label>
            <Input
              id="backdated-drop-address"
              type="text"
              required
              placeholder="Enter destination location"
              value={dropAddress}
              onChange={(e) => {
                setDropAddress(e.target.value)
                clearError('dropAddress')
              }}
              error={fieldErrors.dropAddress}
            />
          </div>
        </div>

        {/* Driver & Vehicle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Select
              id="backdated-driver"
              label="Executing Driver"
              required
              value={selectedDriverId}
              onChange={(val) => {
                setSelectedDriverId(val)
                clearError('driverId')
              }}
              options={[
                { value: '', label: 'Select Active Driver *' },
                ...activeDrivers.map((d) => ({
                  value: d.id,
                  label: `${d.fullName} (${d.driverCode || 'Active'}) — ${d.phone}`,
                })),
              ]}
              error={fieldErrors.driverId}
            />
          </div>

          <div>
            <label htmlFor="backdated-vehicle-needed" className="text-xs font-semibold text-text block mb-1">
              Vehicle Type / Class <span className="text-rose-500">*</span>
            </label>
            <Input
              id="backdated-vehicle-needed"
              type="text"
              required
              placeholder="e.g. Car, Innova Crysta, Traveller"
              value={vehicleNeeded}
              onChange={(e) => setVehicleNeeded(e.target.value)}
            />
          </div>
        </div>

        {/* Odometer Section */}
        <div className="p-4 bg-gray-50 border border-border rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text">
              <Gauge className="w-4 h-4 text-primary" />
              <span>Manual Odometer Verification</span>
            </div>
            {computedDistance > 0 && (
              <span className="text-xs font-bold text-primary bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                Total Distance: {computedDistance} km
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="backdated-start-odo" className="text-xs font-semibold text-text block mb-1">
                Start Odometer Reading (km) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="backdated-start-odo"
                type="number"
                min={0}
                required
                placeholder="e.g. 14200"
                value={startOdo}
                onChange={(e) => {
                  setStartOdo(e.target.value === '' ? '' : Number(e.target.value))
                  clearError('startOdo')
                }}
                error={fieldErrors.startOdo}
              />
            </div>

            <div>
              <label htmlFor="backdated-end-odo" className="text-xs font-semibold text-text block mb-1">
                End Odometer Reading (km) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="backdated-end-odo"
                type="number"
                min={0}
                required
                placeholder="e.g. 14275"
                value={endOdo}
                onChange={(e) => {
                  setEndOdo(e.target.value === '' ? '' : Number(e.target.value))
                  clearError('endOdo')
                }}
                error={fieldErrors.endOdo}
              />
            </div>
          </div>
        </div>

        {/* Commercials */}
        {!isOperations && (
        <div>
          <label htmlFor="backdated-trip-amount" className="text-xs font-semibold text-text block mb-1">
            Agreed Trip Fare (₹)
          </label>
          <Input
            id="backdated-trip-amount"
            type="number"
            min={0}
            placeholder="0"
            value={tripAmount}
            onChange={(e) => setTripAmount(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>
        )}

        {/* Audit Justification */}
        <div>
          <label htmlFor="backdated-justification" className="text-xs font-semibold text-text block mb-1">
            Mandatory Audit Justification (min 10 chars) <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="backdated-justification"
            rows={3}
            required
            placeholder="Explain why this trip was operated offline (e.g. driver phone battery failure during emergency night run; verified signed trip sheet)..."
            value={justification}
            onChange={(e) => {
              setJustification(e.target.value)
              clearError('justification')
            }}
            error={fieldErrors.justification}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={createBackdatedMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={createBackdatedMutation.isPending}
            className="bg-primary hover:bg-primary-dark text-white cursor-pointer"
          >
            {createBackdatedMutation.isPending ? 'Logging Offline Trip...' : 'Submit for Maker-Checker Review'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
