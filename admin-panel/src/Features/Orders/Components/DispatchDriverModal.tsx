import React, { useState } from 'react'
import { formatTime12h } from '@/Lib/Utils'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import {
  useDispatchOrder,
  useOrderEstimate,
  useSuggestedDrivers,
} from '@/Features/Orders/Hooks/UseOrderQueries'
import { DriverPayoutPreviewCard } from '@/Features/Orders/Components/DriverPayoutPreviewCard'
import { CandidateDriverBadge } from '@/Features/Orders/Components/CandidateDriverBadge'
import { getDriverAvailabilityBadgeMeta, resolveOrderScheduledAtIso } from '@/Features/Orders/Utils/CandidateDriverUtils'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { Truck, CheckCircle2, RotateCcw } from 'lucide-react'
import type { Order, DriverSuggestion } from '@/Features/Orders/Types'
import { formatOrderVehicleSummary } from '@/Features/Orders/Utils/OrderFormatters'

interface DispatchDriverModalProps {
  order: Order | null
  preselectedDriver?: DriverSuggestion | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

interface DispatchDriverFormProps {
  order: Order
  preselectedDriver?: DriverSuggestion | null
  onClose: () => void
  onSuccess?: (outsourcedTripId?: string) => void
}

const DispatchDriverForm: React.FC<DispatchDriverFormProps> = ({
  order,
  preselectedDriver,
  onClose,
  onSuccess,
}) => {
  const { canViewPrices, role } = usePriceVisibility()
  const canEditFare = canViewPrices && role !== 'OPERATIONS_EXECUTIVE'
  const [driverId, setDriverId] = useState<string>(preselectedDriver?.id || '')
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState<boolean>(false)
  const [amountOverride, setAmountOverride] = useState<string | null>(null)
  const [overrideReason, setOverrideReason] = useState<string>('')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const scheduledIso = resolveOrderScheduledAtIso(order)
  const dispatchMutation = useDispatchOrder()
  const { data: drivers = [] } = useSuggestedDrivers(
    {
      scheduledAt: scheduledIso,
      regionId: order.pickupRegionId ?? undefined,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
    }
  )
  const selectedDriver = drivers.find((d) => d.id === driverId) ?? null
  const needsOverride = Boolean(selectedDriver?.requiresOverride)
  const { data: estimate, isLoading: isLoadingEstimate } = useOrderEstimate(
    order.id,
    driverId || undefined,
    true,
  )

  const existingFare = order.amount ?? order.fare ?? null
  const chartFare = estimate?.clientEstimate?.estimatedFare ?? null
  const baselineFare = existingFare && existingFare > 0 ? existingFare : chartFare
  const amount = amountOverride !== null
    ? amountOverride
    : baselineFare !== null
      ? String(baselineFare)
      : ''

  const parsedAmount = amount.trim() ? Number(amount.trim()) : NaN
  const isFareChanged = Boolean(
    canEditFare &&
    baselineFare !== null &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    Math.abs(parsedAmount - baselineFare) > 0.009,
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!driverId) {
      setErrorMessage('Please select a driver for dispatch.')
      toast.warning('Please select a driver for dispatch.')
      return
    }

    if (needsOverride && !opsOverrideConfirm) {
      const msg = 'Please confirm the dispatch override for this driver.'
      setErrorMessage(msg)
      toast.warning(msg)
      return
    }

    if (canEditFare && amountOverride !== null) {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        const msg = 'Fare amount must be greater than 0.'
        setAmountError(msg)
        toast.warning(msg)
        return
      }
      setAmountError(null)
    }

    if (isFareChanged && overrideReason.trim().length < 5) {
      const msg = 'Please provide a fare override reason of at least 5 characters.'
      setReasonError(msg)
      toast.warning(msg)
      return
    }
    setReasonError(null)
    setErrorMessage(null)

    try {
      const dispatchScheduledIso = scheduledIso || new Date().toISOString()

      const result = await dispatchMutation.mutateAsync({
        id: order.id,
        payload: {
          driverId,
          scheduledAt: dispatchScheduledIso,
          ...(isFareChanged ? { amount: parsedAmount, note: overrideReason.trim() } : {}),
          ...(needsOverride && opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
        },
      })
      toast.success(`Driver dispatched to order ${order.orderCode || order.id}`)
      onClose()
      onSuccess?.((selectedDriver ?? preselectedDriver)?.driverType === 'OUTSOURCED' ? result.trip.id : undefined)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to dispatch order.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs grid grid-cols-2 gap-2">
        <div>
          <span className="text-text-muted">
            {order.category === 'VEHICLE_CHANGE' ? 'Primary Vehicle:' : 'Vehicle Needed:'}
          </span>
          <p className="font-semibold text-text mt-0.5">
            {formatOrderVehicleSummary(order.vehicle, order.vehicleNeeded)}
          </p>
        </div>
        <div>
          <span className="text-text-muted">Vehicle Number:</span>
          <p className="font-semibold text-text mt-0.5 font-mono">
            {order.vehicle?.vehicleNumber || order.vehicleNumber || '—'}
          </p>
        </div>
        {order.category === 'VEHICLE_CHANGE' && (order.secondaryVehicle || order.draftVehicleData) && (
          <div className="col-span-2 pt-2 mt-1 border-t border-border flex items-center justify-between gap-2">
            <span className="text-text-muted">Swap / Return Vehicle:</span>
            <span className="font-semibold text-text font-mono">
              {order.secondaryVehicle
                ? formatOrderVehicleSummary(order.secondaryVehicle)
                : order.draftVehicleData?.registrationNumber || 'Pending Verification'}
            </span>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
          Select Driver <span className="text-rose-500">*</span>
        </label>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {drivers.map((drv) => {
            const isSelected = driverId === drv.id
            const isDisabled = drv.isSelectable === false
            return (
              <div
                key={drv.id}
                aria-disabled={isDisabled}
                onClick={() => {
                  if (isDisabled) return
                  setDriverId(drv.id)
                  setOpsOverrideConfirm(false)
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

      {canEditFare && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            {baselineFare !== null && isFareChanged && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAmountOverride(null)
                    setOverrideReason('')
                    setReasonError(null)
                    setAmountError(null)
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset to ₹{baselineFare.toLocaleString('en-IN')}
                </button>
              </div>
            )}

            <Input
              id="dispatch-fare-amount"
              name="amount"
              label="Client Fare Amount (₹)"
              type="number"
              min="0.01"
              step="any"
              value={amount}
              onChange={(e) => {
                setAmountOverride(e.target.value)
                if (amountError) setAmountError(null)
              }}
              leftIcon={<span className="text-gray-500 font-bold text-sm">₹</span>}
              placeholder="Client fare"
              error={amountError || undefined}
            />
          </div>

          {isFareChanged && (
            <div>
              <label
                htmlFor="dispatch-fare-override-reason"
                className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
              >
                Fare Override Reason <span className="text-rose-500">*</span>
              </label>
              <Textarea
                id="dispatch-fare-override-reason"
                value={overrideReason}
                onChange={(e) => {
                  setOverrideReason(e.target.value)
                  if (reasonError) setReasonError(null)
                }}
                placeholder="e.g. Updated after confirming route detour"
                rows={2}
                error={reasonError || undefined}
                required
              />
            </div>
          )}

          {driverId && (
            <DriverPayoutPreviewCard
              estimate={estimate?.driverPayoutEstimate}
              isLoading={isLoadingEstimate}
            />
          )}
        </div>
      )}

      <div className="p-3 bg-gray-50 rounded-xl border border-border">
        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
          Client Scheduled Departure Time
        </span>
        <p className="text-sm font-semibold text-text mt-0.5">
          {order.scheduledDate ? `${order.scheduledDate} at ${formatTime12h(order.scheduledTime || '09:00')}` : 'As requested by client'}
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
