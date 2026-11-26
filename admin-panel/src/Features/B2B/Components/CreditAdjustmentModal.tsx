import React, { useState } from 'react'
import { IndianRupee } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { creditAdjustmentSchema } from '@/Features/B2B/Schemas/CompanySchemas'
import { useApplyCreditAdjustment } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Company, CreditAdjustmentType } from '@/Features/B2B/Types'

export interface CreditAdjustmentModalProps {
  isOpen: boolean
  onClose: () => void
  company: Company | null
}

const ADJUSTMENT_TYPES: Array<{ value: CreditAdjustmentType; label: string }> = [
  { value: 'PARTIAL_PAYMENT', label: 'Partial Payment' },
  { value: 'CREDIT_NOTE', label: 'Credit Note' },
  { value: 'REFUND', label: 'Refund' },
]

export const CreditAdjustmentModal: React.FC<CreditAdjustmentModalProps> = ({
  isOpen,
  onClose,
  company,
}) => {
  const companyId = company?.id || ''
  const [type, setType] = useState<CreditAdjustmentType>('PARTIAL_PAYMENT')
  const [amount, setAmount] = useState('')
  const [referenceId, setReferenceId] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const adjustMutation = useApplyCreditAdjustment(companyId)

  const handleClose = () => {
    setType('PARTIAL_PAYMENT')
    setAmount('')
    setReferenceId('')
    setReason('')
    setFieldErrors({})
    setApiError(null)
    onClose()
  }

  if (!company) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    const parsed = creditAdjustmentSchema.safeParse({
      type,
      amount: Number(amount),
      reason: reason.trim(),
      referenceId: referenceId.trim() || undefined,
    })

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path) nextErrors[path] = issue.message
      })
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    try {
      const res = await adjustMutation.mutateAsync(parsed.data)
      toast.success(
        `${res.message} Available credit: ₹${res.credit.availableCredit.toLocaleString('en-IN')}`
      )
      handleClose()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to apply credit adjustment.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Record Credit Adjustment — ${company.name || company.companyName}`}
      description="Restore revolving credit via partial payment, credit note, or refund."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && <Alert variant="error">{apiError}</Alert>}

        <div>
          <label
            htmlFor="credit-adjustment-type"
            className="block text-xs font-semibold text-gray-700 mb-1.5"
          >
            Adjustment Type
          </label>
          <select
            id="credit-adjustment-type"
            value={type}
            onChange={(e) => setType(e.target.value as CreditAdjustmentType)}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            {ADJUSTMENT_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Amount (INR)"
          type="number"
          min={1}
          step="0.01"
          placeholder="e.g. 25000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={fieldErrors.amount}
          required
        />

        <Input
          label="Reference ID / UTR (Optional)"
          placeholder="e.g. UTR-20261126-9988"
          value={referenceId}
          onChange={(e) => setReferenceId(e.target.value)}
          error={fieldErrors.referenceId}
        />

        <Textarea
          label="Adjustment Reason"
          placeholder="e.g. NEFT partial settlement against November trips"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={fieldErrors.reason}
          rows={3}
          required
        />

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={adjustMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" isLoading={adjustMutation.isPending} className="gap-1.5">
            <IndianRupee className="w-3.5 h-3.5" />
            <span>Apply Adjustment</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
