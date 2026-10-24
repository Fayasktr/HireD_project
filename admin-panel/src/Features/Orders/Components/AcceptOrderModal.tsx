import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useAcceptOrder, useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react'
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
  const [selectedDriverId, setSelectedDriverId] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const acceptMutation = useAcceptOrder()
  const { data: suggestedDrivers = [] } = useSuggestedDrivers()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    try {
      await acceptMutation.mutateAsync({
        id: order.id,
        payload: {
          fare: order.fare || 0,
          driverId: selectedDriverId || undefined,
        },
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

      {/* Optional Driver Allocation */}
      <div>
        <label
          htmlFor="accept-order-driver"
          className="text-xs font-semibold text-text block mb-1 flex items-center justify-between"
        >
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-primary" />
            Assign Driver (Optional)
          </span>
          <span className="text-[11px] text-text-muted font-normal">Can be assigned later in Trips</span>
        </label>
        <select
          id="accept-order-driver"
          value={selectedDriverId}
          onChange={(e) => setSelectedDriverId(e.target.value)}
          className="w-full h-10 px-3 text-xs bg-surface border border-border rounded-xl text-text font-medium focus:outline-hidden focus:border-primary"
        >
          <option value="">Leave Unassigned (Assign Later in Trips)</option>
          {suggestedDrivers.map((drv) => (
            <option key={drv.id} value={drv.id}>
              {drv.fullName} ({drv.vehiclePlate || drv.vehicleNumber || 'Standard'} • ★ {drv.rating?.toFixed(1) || '4.8'})
            </option>
          ))}
        </select>
        <p className="text-[11px] text-text-muted mt-1">
          {selectedDriverId
            ? 'Order will be approved and immediately allocated to this driver.'
            : 'Order will be approved as an unassigned trip in Trips Management.'}
        </p>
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
