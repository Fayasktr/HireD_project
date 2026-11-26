import React, { useState } from 'react'
import { AlertTriangle, UserCheck } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { RegionMultiSelect } from '@/Features/B2B/Components/RegionMultiSelect'
import {
  PHONE_REGEX,
  splitPhoneWithCountryCode,
  formatInternationalPhone,
} from '@/Features/B2B/Schemas/CompanySchemas'
import { useUpdateCompany } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Company } from '@/Features/B2B/Types'

interface EditCompanyModalProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface EditCompanyFormProps {
  company: Company
  onClose: () => void
  onSuccess?: () => void
}

function EditCompanyForm({ company, onClose, onSuccess }: EditCompanyFormProps) {
  const initialPhone = splitPhoneWithCountryCode(company.spoc?.phone)
  const [countryCode, setCountryCode] = useState(initialPhone.countryCode)
  const [formData, setFormData] = useState({
    name: company.name || '',
    billingAddress: company.billingAddress || '',
    spocName: company.spoc?.name || '',
    spocEmail: company.spoc?.email || '',
    spocPhone: initialPhone.localDigits,
    notes: company.notes || '',
    auditReason: '',
  })
  const [regionIds, setRegionIds] = useState<string[]>(
    company.regionIds || company.regions?.map((r) => r.id) || []
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const updateCompanyMutation = useUpdateCompany(company.id)

  const isLegalIdentityChanged = formData.name.trim() !== company.name.trim()

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
    if (apiError) setApiError(null)
  }

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {}

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      nextErrors.name = 'Company name must be at least 2 characters'
    }

    if (!formData.billingAddress.trim() || formData.billingAddress.trim().length < 5) {
      nextErrors.billingAddress = 'Billing address must be at least 5 characters'
    }

    if (!formData.spocName.trim() || formData.spocName.trim().length < 2) {
      nextErrors.spocName = 'SPOC name must be at least 2 characters'
    }

    if (!formData.spocEmail.trim() || !/^\S+@\S+\.\S+$/.test(formData.spocEmail.trim())) {
      nextErrors.spocEmail = 'Please enter a valid corporate email'
    }

    if (!formData.spocPhone.trim() || !PHONE_REGEX.test(formData.spocPhone.trim())) {
      nextErrors.spocPhone = 'Please enter a valid 10-digit Indian phone number'
    }

    if (isLegalIdentityChanged) {
      if (!formData.auditReason.trim() || formData.auditReason.trim().length < 10) {
        nextErrors.auditReason = 'Audit reason is mandatory (min 10 characters) when changing Legal Name'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    if (!validateForm()) {
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    try {
      await updateCompanyMutation.mutateAsync({
        name: formData.name.trim(),
        billingAddress: formData.billingAddress.trim(),
        spocName: formData.spocName.trim(),
        spocEmail: formData.spocEmail.trim(),
        spocPhone: formatInternationalPhone(countryCode, formData.spocPhone),
        notes: formData.notes.trim() || undefined,
        auditReason: formData.auditReason.trim() || undefined,
        regionIds,
      })
      toast.edit(`Corporate account "${formData.name.trim()}" updated successfully`)
      onClose()
      onSuccess?.()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to update corporate profile.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {apiError && (
        <Alert variant="error" className="mb-4">
          {apiError}
        </Alert>
      )}

      {/* Corporate Profile Section */}
      <Input
        label="Corporate Legal Name"
        placeholder="e.g. Metro Retail Pvt Ltd"
        value={formData.name}
        onChange={(e) => handleInputChange('name', e.target.value)}
        error={errors.name}
        required
      />

      <Textarea
        label="Billing Address"
        placeholder="Registered commercial billing address"
        value={formData.billingAddress}
        onChange={(e) => handleInputChange('billingAddress', e.target.value)}
        error={errors.billingAddress}
        required
        rows={3}
      />

      {/* SPOC Information Card */}
      <div className="p-6 bg-slate-50/60 border border-gray-200/80 rounded-2xl space-y-4.5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5] shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Primary Single Point of Contact (SPOC)
            </h4>
            <p className="text-[11px] text-gray-400 font-normal">
              Official communications and invoice recipient
            </p>
          </div>
        </div>

        <Input
          label="SPOC Full Name"
          placeholder="Primary contact person"
          value={formData.spocName}
          onChange={(e) => handleInputChange('spocName', e.target.value)}
          error={errors.spocName}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="SPOC Work Email"
            type="email"
            placeholder="Official communications email"
            value={formData.spocEmail}
            disabled={Boolean(company.spoc?.email)}
            helperText={company.spoc?.email ? 'Corporate account login email cannot be changed' : undefined}
            onChange={(e) => handleInputChange('spocEmail', e.target.value)}
            error={errors.spocEmail}
            required
          />

          <PhoneInput
            label="Phone Number"
            placeholder="e.g. 9876543201"
            countryCode={countryCode}
            onCountryCodeChange={setCountryCode}
            value={formData.spocPhone}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
              handleInputChange('spocPhone', digits)
            }}
            error={errors.spocPhone}
            maxLength={10}
            helperText="10-digit mobile number"
            required
          />
        </div>
      </div>

      {/* Sensitive Identity Change Compliance Warning & Audit Reason */}
      {isLegalIdentityChanged && (
        <div className="p-5 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-3.5 animate-in fade-in duration-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h5 className="text-xs font-bold text-amber-900 tracking-wide">
                Sensitive Commercial Entity Modification
              </h5>
              <p className="text-xs text-amber-700/90 mt-0.5 leading-relaxed">
                Modifying the corporate legal entity requires a formal compliance justification.
                This action is permanently recorded in the immutable enterprise audit trail.
              </p>
            </div>
          </div>

          <Textarea
            label="Compliance Audit Reason"
            placeholder="State the formal business rationale or board resolution identifier (min 10 characters)..."
            value={formData.auditReason}
            onChange={(e) => handleInputChange('auditReason', e.target.value)}
            error={errors.auditReason}
            required
            rows={2}
          />
        </div>
      )}

      {/* Operating Regions */}
      <div className="p-4 bg-slate-50/60 border border-gray-200/80 rounded-2xl">
        <RegionMultiSelect
          selectedIds={regionIds}
          onChange={setRegionIds}
        />
      </div>

      {/* Operational Notes */}
      <Textarea
        label="Operational Notes (Optional)"
        placeholder="Key account directives, billing cycles, or dedicated requirements"
        value={formData.notes}
        onChange={(e) => handleInputChange('notes', e.target.value)}
        rows={2}
      />

      {/* Modal Actions */}
      <div className="flex items-center justify-end gap-3 pt-5 border-t border-gray-100">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={updateCompanyMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateCompanyMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </form>
  )
}

export const EditCompanyModal: React.FC<EditCompanyModalProps> = ({
  company,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen || !company) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Corporate Partner Profile"
      description={`Update official details and contact metadata for ${company.name}.`}
      className="max-w-2xl"
    >
      <EditCompanyForm
        company={company}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  )
}
