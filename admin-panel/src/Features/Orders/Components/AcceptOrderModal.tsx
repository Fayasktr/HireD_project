import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Alert } from '@/Components/Ui/Alert'
import { useAcceptOrder } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { ShieldCheck } from 'lucide-react'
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
  const [fare, setFare] = useState<string>(order.fare ? String(order.fare) : '')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const acceptMutation = useAcceptOrder()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const numericFare = parseFloat(fare)
    if (isNaN(numericFare) || numericFare <= 0) {
      setErrorMessage('Please enter a valid commercial fare greater than zero.')
      return
    }

    setErrorMessage(null)
    try {
      await acceptMutation.mutateAsync({
        id: order.id,
        payload: { fare: numericFare },
      })
      onClose()
      onSuccess?.()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to confirm commercial fare.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-text-muted">Haul:</span>
          <span className="font-medium text-text">{order.pickupAddress.split(',')[0]} → {order.dropAddress.split(',')[0]}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Vehicle:</span>
          <span className="font-medium text-text">{order.vehicleNeeded.replace(/_/g, ' ')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Schedule:</span>
          <span className="font-medium text-text">{order.scheduledDate} at {order.scheduledTime}</span>
        </div>
      </div>

      <div>
        <label htmlFor="fareAmount" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
          Agreed Commercial Fare (INR ₹) <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
          <Input
            id="fareAmount"
            type="number"
            step="1"
            min="1"
            value={fare}
            onChange={(e) => setFare(e.target.value)}
            placeholder="e.g. 15400"
            className="pl-8 text-base font-semibold"
            required
            autoFocus
          />
        </div>
        <p className="text-[11px] text-text-muted mt-1">
          Gross freight charges payable by {order.companyName}.
        </p>
      </div>

      <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
        <div className="text-xs text-indigo-950">
          <span className="font-semibold">Automated Delivery Security:</span>
          <p className="text-[11px] text-indigo-800 mt-0.5 leading-snug">
            Upon confirming the fare, an encrypted 4-digit Delivery OTP will be minted and assigned to this order to verify secure handover at the drop location.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={acceptMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
          disabled={acceptMutation.isPending}
        >
          {acceptMutation.isPending ? 'Confirming...' : 'Confirm Fare & Issue OTP'}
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
      title="Confirm Commercial Fare & Accept Order"
      description={`Order ${order.orderCode} • ${order.companyName}`}
    >
      {isOpen && (
        <AcceptOrderForm
          key={`${order.id}-${order.fare ?? ''}`}
          order={order}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
