import React, { useState } from 'react'
import { AlertTriangle, Save } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { GSTIN_REGEX, PHONE_REGEX } from '@/Features/B2B/Schemas/CompanySchemas'
import { useUpdateCompany } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company } from '@/Features/B2B/Types/Index'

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
  const [formData, setFormData] = useState({
    name: company.name || '',
    gstin: company.gstin || '',
    billingAddress: company.billingAddress || '',
    spocName: company.spoc?.name || '',
    spocEmail: company.spoc?.email || '',
    spocPhone: company.spoc?.phone || '',
    notes: company.notes || '',
    auditReason: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const updateCompanyMutation = useUpdateCompany(company.id)

  const isLegalIdentityChanged =
    formData.name.trim() !== company.name.trim() ||
    formData.gstin.trim().toUpperCase() !== company.gstin.trim().toUpperCase()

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

    if (!formData.gstin.trim() || !GSTIN_REGEX.test(formData.gstin.trim().toUpperCase())) {
      nextErrors.gstin = 'GSTIN must match standard 15-character Indian format (e.g. 29ABCDE1234F1Z5)'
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
        nextErrors.auditReason = 'Audit reason is mandatory (min 10 characters) when changing Legal Name or GSTIN'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    if (!validateForm()) return

    try {
      await updateCompanyMutation.mutateAsync({
        name: formData.name.trim(),
        gstin: formData.gstin.trim().toUpperCase(),
        billingAddress: formData.billingAddress.trim(),
        spocName: formData.spocName.trim(),
        spocEmail: formData.spocEmail.trim(),
        spocPhone: formData.spocPhone.trim(),
        notes: formData.notes.trim() || undefined,
        auditReason: formData.auditReason.trim() || undefined,
      })
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      setApiError(getApiErrorMessage(err))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
      {apiError && <Alert variant="error">{apiError}</Alert>}

      {isLegalIdentityChanged && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800 dark:text-amber-300 space-y-1">
            <p className="font-semibold">Sensitive Commercial Entity Modification</p>
            <p>
              Changing the registered Legal Name or 15-character GSTIN impacts taxation and legal invoicing.
              An immutable audit trail record will be committed. Please provide an explicit compliance justification below.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Corporate Legal Name"
          placeholder="e.g. Metro Retail Logistics Pvt Ltd"
          value={formData.name}
          onChange={(e) => handleInputChange('name', e.target.value)}
          error={errors.name}
          required
        />

        <Input
          label="GSTIN (15 Characters)"
          placeholder="29ABCDE1234F1Z5"
          value={formData.gstin}
          onChange={(e) => handleInputChange('gstin', e.target.value.toUpperCase())}
          error={errors.gstin}
          maxLength={15}
          required
        />
      </div>

      <Textarea
        label="Registered Billing Address"
        placeholder="Complete street address, city, state, pincode for GST tax invoicing"
        value={formData.billingAddress}
        onChange={(e) => handleInputChange('billingAddress', e.target.value)}
        error={errors.billingAddress}
        rows={2}
        required
      />

      <div className="border-t border-border pt-4">
        <h4 className="text-xs font-semibold text-text uppercase tracking-wider mb-3">
          Primary Single Point of Contact (SPOC)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            label="SPOC Full Name"
            placeholder="Vikram Malhotra"
            value={formData.spocName}
            onChange={(e) => handleInputChange('spocName', e.target.value)}
            error={errors.spocName}
            required
          />
          <Input
            label="Work Email"
            type="email"
            placeholder="ops@metroretail.com"
            value={formData.spocEmail}
            onChange={(e) => handleInputChange('spocEmail', e.target.value)}
            error={errors.spocEmail}
            required
          />
          <Input
            label="Phone Number"
            placeholder="+91 98765 43210"
            value={formData.spocPhone}
            onChange={(e) => handleInputChange('spocPhone', e.target.value)}
            error={errors.spocPhone}
            required
          />
        </div>
      </div>

      <Textarea
        label="Internal Account Notes (Optional)"
        placeholder="Special operational notes, designated account managers, billing cycle preferences..."
        value={formData.notes}
        onChange={(e) => handleInputChange('notes', e.target.value)}
        rows={2}
      />

      {isLegalIdentityChanged && (
        <div className="pt-2">
          <Textarea
            label="Compliance Audit Reason *"
            placeholder="e.g. Legal corporate restructuring approved under Board Resolution BR-2026-88"
            value={formData.auditReason}
            onChange={(e) => handleInputChange('auditReason', e.target.value)}
            error={errors.auditReason}
            rows={2}
            required
          />
          <p className="text-[11px] text-text-muted mt-1">
            Minimum 10 characters explaining the corporate identity update for financial audits.
          </p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          isLoading={updateCompanyMutation.isPending}
          disabled={updateCompanyMutation.isPending}
          className="flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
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
      description={`Update commercial registration details for ${company.name}`}
      className="max-w-2xl"
    >
      <EditCompanyForm
        key={company.id}
        company={company}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  )
}
