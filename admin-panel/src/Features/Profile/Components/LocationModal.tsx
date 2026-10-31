import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { PhoneInput, SUPPORTED_COUNTRIES } from '@/Components/Ui/PhoneInput'
import { CheckCircle2, XCircle } from 'lucide-react'
import type { OperatingLocation, CreateLocationPayload, LocationStatus } from '../Types'

interface LocationModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (payload: CreateLocationPayload) => Promise<void>
  initialData?: OperatingLocation | null
  isLoading?: boolean
}

interface LocationModalContentProps {
  onClose: () => void
  onSubmit: (payload: CreateLocationPayload) => Promise<void>
  initialData?: OperatingLocation | null
  isLoading: boolean
}

function parsePhoneAndCountry(rawPhone?: string | null): { countryCode: string; phone: string } {
  if (!rawPhone) return { countryCode: '+91', phone: '' }
  const trimmed = rawPhone.trim()
  if (!trimmed) return { countryCode: '+91', phone: '' }

  const sorted = [...SUPPORTED_COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length)
  for (const c of sorted) {
    if (trimmed.startsWith(c.dialCode)) {
      return { countryCode: c.dialCode, phone: trimmed.slice(c.dialCode.length).trim() }
    }
  }

  return { countryCode: '+91', phone: trimmed }
}

const LocationModalContent: React.FC<LocationModalContentProps> = ({
  onClose,
  onSubmit,
  initialData,
  isLoading,
}) => {
  const isEditing = Boolean(initialData)

  const [name, setName] = useState(initialData?.name || '')
  const [hubAddress, setHubAddress] = useState(initialData?.hubAddress || '')

  const initialParsed = parsePhoneAndCountry(initialData?.contactPhone)
  const [countryCode, setCountryCode] = useState(initialParsed.countryCode)
  const [contactPhone, setContactPhone] = useState(initialParsed.phone)
  const [status, setStatus] = useState<LocationStatus>(initialData?.status || 'ACTIVE')

  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) {
      errs.name = 'Zone area / city name is required'
    } else if (name.trim().length > 150) {
      errs.name = 'Zone name cannot exceed 150 characters'
    }

    if (contactPhone.trim()) {
      if (contactPhone.trim().length > 30) {
        errs.contactPhone = 'Phone number cannot exceed 30 characters'
      } else if (!/^\+?[0-9\s-]{7,25}$/.test(contactPhone.trim())) {
        errs.contactPhone = 'Please provide a valid regional contact number'
      }
    }

    if (hubAddress.trim().length > 1000) {
      errs.hubAddress = 'Address cannot exceed 1,000 characters'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const trimmedPhone = contactPhone.trim()
    const finalPhone = trimmedPhone
      ? (trimmedPhone.startsWith('+') ? trimmedPhone : `${countryCode}${trimmedPhone.replace(/\s+/g, '')}`)
      : undefined

    await onSubmit({
      name: name.trim(),
      region: initialData?.region || name.trim(),
      hubAddress: hubAddress.trim(),
      operatingRadiusKm: initialData?.operatingRadiusKm || 30,
      contactPhone: finalPhone,
      status,
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
      {/* Field 1: Zone Area */}
      <div>
        <label htmlFor="location-name" className="block text-xs font-semibold text-foreground mb-1">
          Zone Area <span className="text-red-500">*</span>
        </label>
        <Input
          id="location-name"
          placeholder="e.g. Kochi, Hyderabad, Trivandrum"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
          }}
          disabled={isLoading}
          autoFocus
        />
        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
      </div>

      {/* Field 2: Zonal Office Address (Optional) */}
      <div>
        <label htmlFor="location-hub" className="block text-xs font-semibold text-foreground mb-1">
          Zonal Office Address (Optional)
        </label>
        <Input
          id="location-hub"
          placeholder="e.g. Infopark Phase 2 Cargo Hub, Kakkanad"
          value={hubAddress}
          onChange={(e) => {
            setHubAddress(e.target.value)
            if (errors.hubAddress) setErrors((prev) => ({ ...prev, hubAddress: '' }))
          }}
          disabled={isLoading}
        />
        {errors.hubAddress && <p className="text-xs text-red-500 mt-1">{errors.hubAddress}</p>}
      </div>

      {/* Field 3: Zone Contact Phone */}
      <div>
        <PhoneInput
          id="location-phone"
          label="Zone Contact Phone (Optional)"
          placeholder="e.g. 98470 12345"
          countryCode={countryCode}
          countryCodeWidth="w-28"
          onCountryCodeChange={setCountryCode}
          value={contactPhone}
          onChange={(e) => {
            setContactPhone(e.target.value)
            if (errors.contactPhone) setErrors((prev) => ({ ...prev, contactPhone: '' }))
          }}
          disabled={isLoading}
          error={errors.contactPhone}
        />
      </div>

      {/* Field 4: Operating Status (Button-like Radio Buttons) */}
      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">
          Operating Status
        </label>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Operating Status">
          <button
            type="button"
            role="radio"
            aria-checked={status === 'ACTIVE'}
            onClick={() => setStatus('ACTIVE')}
            disabled={isLoading}
            className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
              status === 'ACTIVE'
                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-400 font-semibold shadow-xs ring-2 ring-emerald-500/20'
                : 'bg-surface border-border text-foreground-muted hover:bg-surface-muted/60'
            }`}
          >
            <CheckCircle2
              className={`w-4 h-4 ${
                status === 'ACTIVE' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground-muted'
              }`}
            />
            <span>Active</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={status === 'INACTIVE'}
            onClick={() => setStatus('INACTIVE')}
            disabled={isLoading}
            className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
              status === 'INACTIVE'
                ? 'bg-surface-muted border-foreground-muted/60 text-foreground font-semibold shadow-xs ring-2 ring-border'
                : 'bg-surface border-border text-foreground-muted hover:bg-surface-muted/60'
            }`}
          >
            <XCircle
              className={`w-4 h-4 ${
                status === 'INACTIVE' ? 'text-foreground-muted' : 'text-foreground-muted'
              }`}
            />
            <span>Inactive</span>
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={isLoading}
        >
          {isEditing ? 'Save Changes' : 'Create Zone'}
        </Button>
      </div>
    </form>
  )
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading = false,
}) => {
  if (!isOpen) return null

  const isEditing = Boolean(initialData)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Operating Zone' : 'Add Operating Zone'}
      description={
        isEditing
          ? 'Modify zone coverage details and operational status for this service area.'
          : 'Define a new active operating zone where HireD logistics and drivers operate.'
      }
      bodyClassName="overflow-visible"
    >
      <LocationModalContent
        key={initialData?.id || 'new-location'}
        onClose={onClose}
        onSubmit={onSubmit}
        initialData={initialData}
        isLoading={isLoading}
      />
    </Modal>
  )
}
