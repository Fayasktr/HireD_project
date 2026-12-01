import { useState, type FormEvent } from 'react'
import { PlusCircle, AlertCircle } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { useCreateApprovalMutation } from '../Hooks/UseApprovalsQueries'
import type { ApprovalRequestType } from '../Types'

export interface CreateApprovalModalProps {
  isOpen: boolean
  onClose: () => void
}

const REQUEST_TYPE_OPTIONS: Array<{ value: ApprovalRequestType; label: string; defaultTargetType: string }> = [
  { value: 'COMPANY_CREDIT_LIMIT', label: 'B2B Revolving Credit Limit', defaultTargetType: 'COMPANY' },
  { value: 'CLIENT_PRICE_CHART', label: 'Client Price Chart Revision', defaultTargetType: 'PRICE_CHART' },
  { value: 'OUTSOURCED_PAYOUT', label: 'Outsourced Partner Payout', defaultTargetType: 'PAYOUT' },
  { value: 'BACKDATED_TRIP', label: 'Back-Dated Trip Manual Entry', defaultTargetType: 'TRIP' },
  { value: 'DRIVER_SALARY_CHANGE', label: 'Driver Salary Change', defaultTargetType: 'DRIVER' },
  { value: 'GENERAL', label: 'General Dual-Control Approval', defaultTargetType: 'GENERAL' },
]

export function CreateApprovalModal({ isOpen, onClose }: CreateApprovalModalProps) {
  const [requestType, setRequestType] = useState<ApprovalRequestType>('COMPANY_CREDIT_LIMIT')
  const [targetType, setTargetType] = useState('COMPANY')
  const [targetId, setTargetId] = useState('')
  const [amount, setAmount] = useState<string>('')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const createMutation = useCreateApprovalMutation()

  if (!isOpen) return null

  const handleRequestTypeChange = (newType: ApprovalRequestType) => {
    setRequestType(newType)
    const opt = REQUEST_TYPE_OPTIONS.find((o) => o.value === newType)
    if (opt) setTargetType(opt.defaultTargetType)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!targetId.trim()) {
      setFormError('Target ID or Entity Reference is required.')
      return
    }

    if (!reason.trim()) {
      setFormError('A justification note is required for the audit record.')
      return
    }

    const payloadJson: Record<string, unknown> = {
      reason: reason.trim(),
    }

    if (amount) {
      const numAmount = Number(amount)
      if (!Number.isNaN(numAmount)) {
        if (requestType === 'COMPANY_CREDIT_LIMIT') {
          payloadJson.creditLimit = numAmount
        } else if (requestType === 'OUTSOURCED_PAYOUT') {
          payloadJson.outsourcedAmount = numAmount
        } else if (requestType === 'DRIVER_SALARY_CHANGE') {
          payloadJson.monthlySalary = numAmount
        } else {
          payloadJson.amount = numAmount
        }
      }
    }

    try {
      await createMutation.mutateAsync({
        requestType,
        targetType: targetType.trim() || 'GENERAL',
        targetId: targetId.trim(),
        payloadJson,
      })
      onClose()
      setTargetId('')
      setAmount('')
      setReason('')
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to submit approval request.')
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Dual-Control Approval Request"
      description="Submit a request for independent secondary administrator review."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          </Alert>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Request Type *
          </label>
          <select
            value={requestType}
            onChange={(e) => handleRequestTypeChange(e.target.value as ApprovalRequestType)}
            className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          >
            {REQUEST_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
              Target Type *
            </label>
            <input
              type="text"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              placeholder="e.g. COMPANY"
              className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
              Target ID / Ref *
            </label>
            <input
              type="text"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              placeholder="e.g. UUID or code"
              className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Commercial / Financial Amount (₹ Optional)
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 150000"
            className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Audit Justification & Notes *
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Explain why this dual-control submission is requested..."
            className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
            required
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={createMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={createMutation.isPending}
            disabled={createMutation.isPending}
          >
            <PlusCircle className="w-4 h-4 mr-1.5" />
            Submit Request
          </Button>
        </div>
      </form>
    </Modal>
  )
}
