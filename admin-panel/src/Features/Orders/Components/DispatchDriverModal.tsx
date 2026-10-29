import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useDispatchOrder, useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Truck, Sparkles, CheckCircle2 } from 'lucide-react'
import type { Order, DriverSuggestion } from '@/Features/Orders/Types'

interface DispatchDriverModalProps {
  order: Order | null
  preselectedDriver?: DriverSuggestion | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface DispatchDriverFormProps {
  order: Order
  preselectedDriver?: DriverSuggestion | null
  onClose: () => void
  onSuccess?: () => void
}

const DispatchDriverForm: React.FC<DispatchDriverFormProps> = ({
  order,
  preselectedDriver,
  onClose,
  onSuccess,
}) => {
  const [driverId, setDriverId] = useState<string>(preselectedDriver?.id || '')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const dispatchMutation = useDispatchOrder()
  const { data: drivers = [] } = useSuggestedDrivers()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!driverId) {
      setErrorMessage('Please select a driver for dispatch.')
      toast.warning('Please select a driver for dispatch.')
      return
    }

    setErrorMessage(null)
    try {
      const scheduledIso =
        order.scheduledAt ||
        (order.scheduledDate
          ? new Date(`${order.scheduledDate}T${order.scheduledTime || '09:00'}:00.000Z`).toISOString()
          : new Date().toISOString())

      await dispatchMutation.mutateAsync({
        id: order.id,
        payload: {
          driverId,
          scheduledAt: scheduledIso,
        },
      })
      toast.success(`Driver dispatched to order ${order.orderCode || order.id}`)
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to dispatch order.')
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

      <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs grid grid-cols-2 gap-2">
        <div>
          <span className="text-text-muted">Vehicle Needed:</span>
          <p className="font-semibold text-text mt-0.5">{order.vehicleNeeded.replace(/_/g, ' ')}</p>
        </div>
        <div>
          <span className="text-text-muted">Vehicle Number:</span>
          <p className="font-semibold text-text mt-0.5 font-mono">{order.vehicleNumber || '—'}</p>
        </div>
      </div>

      {/* Driver Selection List */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2 flex items-center justify-between">
          <span>Select Driver <span className="text-rose-500">*</span></span>
          <span className="text-indigo-600 font-medium flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Proximity Matched
          </span>
        </label>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {drivers.map((drv) => {
            const isSelected = driverId === drv.id
            return (
              <div
                key={drv.id}
                onClick={() => setDriverId(drv.id)}
                className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20'
                    : 'border-border bg-surface hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-text">{drv.fullName}</span>
                      {drv.rating != null ? (
                        <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">
                          ★ {drv.rating.toFixed(1)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">
                      {drv.vehiclePlate || drv.vehicleNumber || '—'} • {drv.phone}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-indigo-700">{drv.distanceKm} km away</span>
                  {isSelected && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 ml-auto mt-1" />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Client Scheduled Departure Time (Locked - Decided by Client) */}
      <div className="p-3 bg-gray-50 rounded-xl border border-border">
        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
          Client Scheduled Departure Time
        </span>
        <p className="text-sm font-semibold text-text mt-0.5">
          {order.scheduledDate ? `${order.scheduledDate} at ${order.scheduledTime || '09:00'}` : 'As requested by client'}
        </p>
        <p className="text-[11px] text-text-muted mt-1">
          Departure time is set by the client. Assigning a driver converts this request into an operational trip.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={dispatchMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
          disabled={dispatchMutation.isPending || !driverId}
        >
          {dispatchMutation.isPending ? 'Assigning...' : 'Assign Driver'}
        </Button>
      </div>
    </form>
  )
}

export const DispatchDriverModal: React.FC<DispatchDriverModalProps> = ({
  order,
  preselectedDriver,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!order) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign Driver"
      description={`Assign driver to ${order.orderCode} • ${order.pickupAddress.split(',')[0]} → ${order.dropAddress.split(',')[0]}`}
      className="max-w-xl"
    >
      {isOpen && (
        <DispatchDriverForm
          key={`${order.id}-${preselectedDriver?.id || ''}`}
          order={order}
          preselectedDriver={preselectedDriver}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
