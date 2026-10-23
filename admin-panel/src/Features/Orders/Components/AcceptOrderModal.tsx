import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useAcceptOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { CheckCircle2, ShieldCheck } from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface AcceptOrderModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface AcceptOrderFormProps {
  order: Order
  onClose: () => void
  onSuccess?: () => void
}

const AcceptOrderForm: React.FC<AcceptOrderFormProps> = ({ order, onClose, onSuccess }) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const acceptMutation = useAcceptOrder()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    try {
      await acceptMutation.mutateAsync({
        id: order.id,
        payload: { fare: order.fare || 0 },
      })
      onClose()
      onSuccess?.()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to approve trip request.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      {/* Trip Request Summary */}
      <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-xs space-y-2">
        <div className="flex justify-between">
          <span className="text-text-muted">Corporate Client:</span>
          <span className="font-bold text-text">{order.companyName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Route:</span>
          <span className="font-medium text-text">
            {order.pickupAddress.split(',')[0]} → {order.dropAddress.split(',')[0]}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Vehicle Requested:</span>
          <span className="font-medium text-text">{order.vehicleNeeded.replace(/_/g, ' ')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Schedule:</span>
          <span className="font-medium text-text">
            {order.scheduledDate} at {order.scheduledTime}
          </span>
        </div>
      </div>

      <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-950">
          <span className="font-semibold">Approval Confirmation:</span>
          <p className="text-[11px] text-emerald-800 mt-0.5 leading-snug">
            Approving this request confirms the booking for transit. The platform will automatically issue drop-off verification credentials to the client once a driver is assigned.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={acceptMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer inline-flex items-center gap-1.5"
          disabled={acceptMutation.isPending}
        >
          <CheckCircle2 className="w-4 h-4" />
          {acceptMutation.isPending ? 'Approving...' : 'Approve Request'}
        </Button>
      </div>
    </form>
  )
}

export const AcceptOrderModal: React.FC<AcceptOrderModalProps> = ({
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
      title={`Approve Trip Request ${order.orderCode}`}
      description="Review order specifications and approve for driver assignment"
      className="max-w-md"
    >
      <AcceptOrderForm order={order} onClose={onClose} onSuccess={onSuccess} />
    </Modal>
  )
}
