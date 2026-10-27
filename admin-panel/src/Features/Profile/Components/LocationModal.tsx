import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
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

const LocationModalContent: React.FC<LocationModalContentProps> = ({
  onClose,
  onSubmit,
  initialData,
  isLoading,
}) => {
  const isEditing = Boolean(initialData)

  const [name, setName] = useState(initialData?.name || '')
  const [region, setRegion] = useState(initialData?.region || '')
  const [hubAddress, setHubAddress] = useState(initialData?.hubAddress || '')
  const [operatingRadiusKm, setOperatingRadiusKm] = useState(
    String(initialData?.operatingRadiusKm || 35)
  )
  const [contactPhone, setContactPhone] = useState(initialData?.contactPhone || '')
  const [status, setStatus] = useState<LocationStatus>(initialData?.status || 'ACTIVE')

  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) {
      errs.name = 'Location name / city is required'
    }
    if (!region.trim()) {
      errs.region = 'State or region is required'
    }
    if (!hubAddress.trim()) {
      errs.hubAddress = 'Central hub address is required'
    }
    const radiusNum = Number(operatingRadiusKm)
    if (isNaN(radiusNum) || radiusNum <= 0) {
      errs.operatingRadiusKm = 'Operating radius must be greater than 0 km'
    }
    if (contactPhone.trim() && !/^\+?[0-9\s-]{7,15}$/.test(contactPhone.trim())) {
      errs.contactPhone = 'Please provide a valid contact phone number'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    await onSubmit({
      name: name.trim(),
      region: region.trim(),
      hubAddress: hubAddress.trim(),
      operatingRadiusKm: Number(operatingRadiusKm),
      contactPhone: contactPhone.trim() || undefined,
      status,
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
      <div>
        <label htmlFor="location-name" className="block text-xs font-semibold text-foreground mb-1">
          Place / City Name <span className="text-red-500">*</span>
        </label>
        <Input
          id="location-name"
          placeholder="e.g. Kochi, Bengaluru, Chennai"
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

      <div>
        <label htmlFor="location-region" className="block text-xs font-semibold text-foreground mb-1">
          State / Administrative Region <span className="text-red-500">*</span>
        </label>
        <Input
          id="location-region"
          placeholder="e.g. Kerala - Central Zone, Karnataka"
          value={region}
          onChange={(e) => {
            setRegion(e.target.value)
            if (errors.region) setErrors((prev) => ({ ...prev, region: '' }))
          }}
          disabled={isLoading}
        />
        {errors.region && <p className="text-xs text-red-500 mt-1">{errors.region}</p>}
      </div>

      <div>
        <label htmlFor="location-hub" className="block text-xs font-semibold text-foreground mb-1">
          Central Hub / Dispatch Office Address <span className="text-red-500">*</span>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="location-radius" className="block text-xs font-semibold text-foreground mb-1">
            Operating Radius (km) <span className="text-red-500">*</span>
          </label>
          <Input
            id="location-radius"
            type="number"
            min={1}
            max={500}
            placeholder="e.g. 50"
            value={operatingRadiusKm}
            onChange={(e) => {
              setOperatingRadiusKm(e.target.value)
              if (errors.operatingRadiusKm) setErrors((prev) => ({ ...prev, operatingRadiusKm: '' }))
            }}
            disabled={isLoading}
          />
          {errors.operatingRadiusKm && (
            <p className="text-xs text-red-500 mt-1">{errors.operatingRadiusKm}</p>
          )}
        </div>

        <div>
          <label htmlFor="location-phone" className="block text-xs font-semibold text-foreground mb-1">
            Regional Hotline (Optional)
          </label>
          <Input
            id="location-phone"
            placeholder="e.g. +91 98470 12345"
            value={contactPhone}
            onChange={(e) => {
              setContactPhone(e.target.value)
              if (errors.contactPhone) setErrors((prev) => ({ ...prev, contactPhone: '' }))
            }}
            disabled={isLoading}
          />
          {errors.contactPhone && (
            <p className="text-xs text-red-500 mt-1">{errors.contactPhone}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="location-status" className="block text-xs font-semibold text-foreground mb-1">
          Operating Status
        </label>
        <select
          id="location-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as LocationStatus)}
          disabled={isLoading}
          className="w-full h-10 px-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="ACTIVE">Active (Live Fleet Operations)</option>
          <option value="INACTIVE">Inactive (Temporarily Suspended)</option>
        </select>
      </div>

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
          {isEditing ? 'Save Changes' : 'Create Location'}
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
      title={isEditing ? 'Edit Operating Location' : 'Add Operating Location'}
      description={
        isEditing
          ? 'Modify operating coverage details and status for this service area.'
          : 'Define a new active operating location where HireD logistics and drivers are available.'
      }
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
