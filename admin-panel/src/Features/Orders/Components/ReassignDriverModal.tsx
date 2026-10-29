import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useReassignDriver, useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Truck, CheckCircle2 } from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface ReassignDriverModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface ReassignDriverFormProps {
  order: Order
  onClose: () => void
  onSuccess?: () => void
}

const ReassignDriverForm: React.FC<ReassignDriverFormProps> = ({ order, onClose, onSuccess }) => {
  const [newDriverId, setNewDriverId] = useState<string>('')
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [driverError, setDriverError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const reassignMutation = useReassignDriver()
  const { data: drivers = [] } = useSuggestedDrivers()

  // Filter out current driver
  const eligibleDrivers = drivers.filter((d) => d.id !== order.driverId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    let hasError = false
    if (!newDriverId) {
      setDriverError('Please select a replacement driver.')
      hasError = true
    }

    if (!reason.trim() || reason.trim().length < 5) {
      setReasonError('A mandatory reassignment reason of at least 5 characters is required.')
      hasError = true
    }

    if (hasError) {
      toast.warning('Please select a replacement driver and provide a valid reason.')
      return
    }

    setDriverError(null)
    setReasonError(null)
    setErrorMessage(null)
    try {
      const tripId = order.tripId || 'trp-current'
      await reassignMutation.mutateAsync({
        tripId,
        payload: {
          newDriverId,
          reason: reason.trim(),
        },
      })
      toast.edit(`Driver reassigned for trip successfully`)
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to reassign trip driver.')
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

      <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900">
        <span className="font-semibold">Current Driver: </span>
        <span>{order.driverName || '—'} ({order.driverPhone || '—'})</span>
      </div>

      {/* Replacement Driver Selection */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
          Select Replacement Driver <span className="text-rose-500">*</span>
        </label>

        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {eligibleDrivers.map((drv) => {
            const isSelected = newDriverId === drv.id
            return (
              <div
                key={drv.id}
                onClick={() => {
                  setNewDriverId(drv.id)
                  if (driverError) setDriverError(null)
                }}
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

      {/* Reassignment Reason */}
      <div>
        <label htmlFor="reassignReason" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
          Mandatory Reassignment Reason <span className="text-rose-500">*</span>
        </label>
        <Textarea
          id="reassignReason"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (reasonError) setReasonError(null)
            if (errorMessage) setErrorMessage(null)
          }}
          placeholder="e.g. Primary driver reported sudden vehicle mechanical issue prior to departure."
          rows={3}
          error={reasonError || undefined}
          required
        />
        <p className="text-[11px] text-text-muted mt-1">
          Appended to trip audit logs for operations tracking and accountability.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={reassignMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
          disabled={reassignMutation.isPending || !newDriverId}
        >
          {reassignMutation.isPending ? 'Reassigning...' : 'Reassign Driver'}
        </Button>
      </div>
    </form>
  )
}

export const ReassignDriverModal: React.FC<ReassignDriverModalProps> = ({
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
      title="Reassign Driver"
      description={`Reassign driver for ${order.orderCode} • Current: ${order.driverName || 'Primary Driver'}`}
      className="max-w-xl"
    >
      {isOpen && (
        <ReassignDriverForm
          key={order.id}
          order={order}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
