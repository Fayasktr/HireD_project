import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useCreditDecision, useRejectOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Mail } from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface RejectOrderModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface RejectOrderFormProps {
  order: Order
  onClose: () => void
  onSuccess?: () => void
}

const RejectOrderForm: React.FC<RejectOrderFormProps> = ({ order, onClose, onSuccess }) => {
  const isCreditHeld = order.status === 'HELD_FOR_CREDIT_APPROVAL'
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const rejectMutation = useRejectOrder()
  const creditDecisionMutation = useCreditDecision()
  const isSubmitting = rejectMutation.isPending || creditDecisionMutation.isPending

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim() || reason.trim().length < 5) {
      setReasonError('Please provide a mandatory decline reason of at least 5 characters.')
      toast.warning('Please provide a mandatory decline reason of at least 5 characters.')
      return
    }

    setReasonError(null)
    setErrorMessage(null)
    try {
      if (isCreditHeld) {
        // reject credit-held orders via admin credit-decision endpoint
        await creditDecisionMutation.mutateAsync({
          id: order.id,
          payload: { action: 'REJECT', reason: reason.trim() },
        })
      } else {
        await rejectMutation.mutateAsync({
          id: order.id,
          payload: { reason: reason.trim() },
        })
      }
      toast.delete(`Order ${order.orderCode || order.id} declined`)
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to decline order.')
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

      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
        <Mail className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="text-xs text-rose-950">
          <span className="font-semibold">Automated Brevo Notification:</span>
          <p className="text-[11px] text-rose-800 mt-0.5 leading-snug">
            Declining this order will automatically trigger an email notification to the corporate client SPOC explaining the unavailability reason.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="rejectionReason" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
          Reason for Declining <span className="text-rose-500">*</span>
        </label>
        <Textarea
          id="rejectionReason"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (reasonError) setReasonError(null)
            if (errorMessage) setErrorMessage(null)
          }}
          placeholder="e.g. Heavy flatbed trailer fleet unavailable for requested oversized haul route on this date."
          rows={4}
          error={reasonError || undefined}
          required
          autoFocus
        />
        <p className="text-[11px] text-text-muted mt-1">
          Minimum 5 characters. Be clear and professional as this text is delivered to the client.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Declining...' : 'Decline Order'}
        </Button>
      </div>
    </form>
  )
}

export const RejectOrderModal: React.FC<RejectOrderModalProps> = ({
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
      title="Decline Order Request"
      description={`Decline ${order.orderCode} from ${order.companyName}`}
    >
      {isOpen && (
        <RejectOrderForm
          key={order.id}
          order={order}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
