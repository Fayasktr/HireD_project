import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useReassignDriver, useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { CandidateDriverBadge } from '@/Features/Orders/Components/CandidateDriverBadge'
import { getDriverAvailabilityBadgeMeta, resolveOrderScheduledAtIso } from '@/Features/Orders/Utils/CandidateDriverUtils'
import { Truck, CheckCircle2 } from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface ReassignDriverModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

interface ReassignDriverFormProps {
  order: Order
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

const ReassignDriverForm: React.FC<ReassignDriverFormProps> = ({ order, onClose, onSuccess }) => {
  const [newDriverId, setNewDriverId] = useState<string>('')
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState<boolean>(false)
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [driverError, setDriverError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const reassignMutation = useReassignDriver()
  const scheduledIso = resolveOrderScheduledAtIso(order)
  const { data: drivers = [] } = useSuggestedDrivers({
    ...(scheduledIso ? { scheduledAt: scheduledIso } : {}),
    ...(order.tripId ? { excludeTripId: order.tripId } : {}),
    regionId: order.pickupRegionId ?? undefined,
    pickupLatitude: order.pickupLatitude,
    pickupLongitude: order.pickupLongitude,
  })

  // Filter out current driver
  const eligibleDrivers = drivers.filter((d) => d.id !== order.driverId)
  const selectedDriver = eligibleDrivers.find((d) => d.id === newDriverId) ?? null
  const needsOverride = Boolean(selectedDriver?.requiresOverride)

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

    if (needsOverride && !opsOverrideConfirm) {
      const msg = 'Please confirm the dispatch override for this driver.'
      setErrorMessage(msg)
      toast.warning(msg)
      return
    }

    setDriverError(null)
    setReasonError(null)
    setErrorMessage(null)
    try {
      const tripId = order.tripId || 'trp-current'
      const result = await reassignMutation.mutateAsync({
        tripId,
        payload: {
          newDriverId,
          reason: reason.trim(),
          ...(needsOverride && opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
        },
      })
      toast.edit(`Driver reassigned for trip successfully`)
      onClose()
      onSuccess?.(selectedDriver?.driverType === 'OUTSOURCED' ? result.tripId : undefined)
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
            const isDisabled = drv.isSelectable === false
            return (
              <div
                key={drv.id}
                aria-disabled={isDisabled}
                onClick={() => {
                  if (isDisabled) return
                  setNewDriverId(drv.id)
                  setOpsOverrideConfirm(false)
                  if (driverError) setDriverError(null)
                  if (errorMessage) setErrorMessage(null)
                }}
                className={`p-3 rounded-xl border transition-all flex items-center justify-between ${
                  isDisabled
                    ? 'border-border bg-gray-50 opacity-60 cursor-not-allowed'
                    : isSelected
                      ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20 cursor-pointer'
                      : 'border-border bg-surface hover:border-gray-300 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-text">{drv.fullName}</span>
                      <CandidateDriverBadge driver={drv} />
                      {drv.rating != null ? (
                        <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">
                          ★ {drv.rating.toFixed(1)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-text-muted mt-0.5 truncate">
                      {drv.vehiclePlate || drv.vehicleNumber || '—'} • {drv.phone}
                      {drv.conflictTrip ? ` • ${getDriverAvailabilityBadgeMeta(drv).description}` : ''}
                    </p>
                  </div>
                </div>

                {isSelected && !isDisabled && (
                  <div className="text-right shrink-0 ml-2">
                    <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {needsOverride && (
          <label className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 cursor-pointer">
            <input
              type="checkbox"
              checked={opsOverrideConfirm}
              onChange={(e) => {
                setOpsOverrideConfirm(e.target.checked)
                if (errorMessage) setErrorMessage(null)
              }}
              className="mt-0.5 accent-amber-600"
            />
            <span>Confirm override for this driver</span>
          </label>
        )}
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
