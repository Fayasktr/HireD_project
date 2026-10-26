import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useAdjustFare } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { AlertCircle } from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface AdjustFareModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface AdjustFareFormProps {
  order: Order
  onClose: () => void
  onSuccess?: () => void
}

const AdjustFareForm: React.FC<AdjustFareFormProps> = ({ order, onClose, onSuccess }) => {
  const [amount, setAmount] = useState<string>(order.fare ? String(order.fare) : '')
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ amount?: string; reason?: string }>({})
  const adjustMutation = useAdjustFare()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errors: { amount?: string; reason?: string } = {}
    const numericAmount = parseFloat(amount)
    if (isNaN(numericAmount) || numericAmount <= 0) {
      errors.amount = 'Please enter an adjusted fare greater than zero.'
    }

    if (!reason.trim() || reason.trim().length < 5) {
      errors.reason = 'A mandatory audit reason of at least 5 characters is required.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.warning('Please provide a valid adjusted fare and audit reason.')
      return
    }

    setFieldErrors({})
    setErrorMessage(null)
    try {
      await adjustMutation.mutateAsync({
        id: order.id,
        payload: {
          amount: numericAmount,
          reason: reason.trim(),
        },
      })
      toast.edit(`Fare for order ${order.orderCode || order.id} adjusted to ₹${numericAmount.toLocaleString('en-IN')}`)
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to adjust commercial fare.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div>
        <label htmlFor="newAmount" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
          New Agreed Fare (INR ₹) <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
          <Input
            id="newAmount"
            type="number"
            step="1"
            min="1"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              if (fieldErrors.amount) setFieldErrors((prev) => ({ ...prev, amount: undefined }))
            }}
            placeholder="e.g. 16200"
            className="pl-8 text-base font-semibold"
            error={fieldErrors.amount}
            required
            autoFocus
          />
        </div>
      </div>

      <div>
        <label htmlFor="auditReason" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
          Reason for Adjustment <span className="text-rose-500">*</span>
        </label>
        <Textarea
          id="auditReason"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (fieldErrors.reason) setFieldErrors((prev) => ({ ...prev, reason: undefined }))
          }}
          placeholder="e.g. Detention waiting charge for 3 hours loading delay at pickup warehouse depot."
          rows={3}
          error={fieldErrors.reason}
          required
        />
        <p className="text-[11px] text-text-muted mt-1 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          This note will be recorded in the order audit log for operations and billing records.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={adjustMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
          disabled={adjustMutation.isPending}
        >
          {adjustMutation.isPending ? 'Saving...' : 'Save Updated Fare'}
        </Button>
      </div>
    </form>
  )
}

export const AdjustFareModal: React.FC<AdjustFareModalProps> = ({
  order,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!order) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Commercial Fare"
      description={`Order ${order.orderCode} • Current Fare: ₹${order.fare?.toLocaleString() || '0'}`}
    >
      {isOpen && (
        <AdjustFareForm
          key={`${order.id}-${order.fare ?? ''}`}
          order={order}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
