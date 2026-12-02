import React, { useState, useMemo } from 'react'
import { formatTime12h } from '@/Lib/Utils'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import {
  useAcceptOrder,
  useCreditDecision,
  useOrderEstimate,
  useSuggestedDrivers,
} from '@/Features/Orders/Hooks/UseOrderQueries'
import { DriverPayoutPreviewCard } from '@/Features/Orders/Components/DriverPayoutPreviewCard'
import {
  getDriverAvailabilityBadgeMeta,
  resolveOrderScheduledAtIso,
} from '@/Features/Orders/Utils/CandidateDriverUtils'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { CheckCircle2, RotateCcw, ShieldCheck, Sparkles, UserCheck } from 'lucide-react'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import type { Order } from '@/Features/Orders/Types'
import { formatOrderVehicleSummary } from '@/Features/Orders/Utils/OrderFormatters'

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
  const { canViewPrices, role } = usePriceVisibility()
  const canEditFare = canViewPrices && role !== 'OPERATIONS_EXECUTIVE'
  const isCreditHeld = order.status === 'HELD_FOR_CREDIT_APPROVAL'
  const existingFare = order.amount ?? order.fare ?? null

  const [amountOverride, setAmountOverride] = useState<string | null>(null)
  const [selectedDriverId, setSelectedDriverId] = useState<string>('')
  const [opsOverrideConfirm, setOpsOverrideConfirm] = useState<boolean>(false)
  const [overrideReason, setOverrideReason] = useState<string>('')
  const [creditOverrideReason, setCreditOverrideReason] = useState<string>('')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [overrideReasonError, setOverrideReasonError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const acceptMutation = useAcceptOrder()
  const creditDecisionMutation = useCreditDecision()
  const isSubmitting = acceptMutation.isPending || creditDecisionMutation.isPending

  const scheduledIso = resolveOrderScheduledAtIso(order)
  const { data: drivers = [], isLoading: isLoadingDrivers } = useSuggestedDrivers(
    {
      scheduledAt: scheduledIso,
      regionId: order.pickupRegionId ?? undefined,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
    }
  )
  const selectedDriver = drivers.find((d) => d.id === selectedDriverId) ?? null
  const needsOverride = Boolean(selectedDriver?.requiresOverride)
  const { data: estimate, isLoading: isLoadingEstimate } = useOrderEstimate(
    order.id,
    selectedDriverId || undefined,
    true,
  )

  const chartEstimatedFare = estimate?.clientEstimate?.estimatedFare ?? null
  const baselineFare =
    chartEstimatedFare ??
    (order.estimatedAmount && order.estimatedAmount > 0 ? order.estimatedAmount : null)
  const defaultAmount = existingFare && existingFare > 0
    ? String(existingFare)
    : chartEstimatedFare !== null
      ? String(chartEstimatedFare)
      : ''
  const amount = amountOverride !== null ? amountOverride : defaultAmount

  const parsedAmount = amount.trim() ? Number(amount.trim()) : NaN
  const isFareOverridden = Boolean(
    !isCreditHeld &&
    canEditFare &&
    baselineFare !== null &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    Math.abs(parsedAmount - baselineFare) > 0.009,
  )

  const missingChartForAdmin =
    canEditFare &&
    !isLoadingEstimate &&
    estimate !== undefined &&
    !estimate.clientEstimate &&
    !(existingFare && existingFare > 0)

  const missingChartForOps =
    !canEditFare &&
    !isLoadingEstimate &&
    estimate !== undefined &&
    !estimate.hasEstimate &&
    !(existingFare && existingFare > 0)

  const driverOptions = useMemo(
    () => [
      { value: '', label: 'Leave Unassigned (Assign Later in Trips)' },
      ...drivers.map((drv) => {
        const vehicle = drv.vehiclePlate || drv.vehicleNumber || drv.vehicleModel
        const badgeMeta = getDriverAvailabilityBadgeMeta(drv)
        return {
          value: drv.id,
          label: `${drv.fullName}${vehicle ? ` (${vehicle})` : ''}`,
          badge: badgeMeta.label,
          badgeVariant: badgeMeta.variant,
          description: badgeMeta.description,
          disabled: drv.isSelectable === false,
        }
      }),
    ],
    [drivers],
  )

  const validateAmount = (value: string): string | null => {
    if (!canViewPrices) return null
    const trimmed = value.trim()
    if (!trimmed) {
      return 'Amount is required'
    }
    const parsed = Number(trimmed)
    if (isNaN(parsed) || parsed <= 0) {
      return 'Amount must be greater than 0'
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (missingChartForOps) {
      const msg = 'No active client price chart matched. Escalate to Admin or Accounts.'
      setErrorMessage(msg)
      toast.warning(msg)
      return
    }

    if (canEditFare) {
      const validationError = validateAmount(amount)
      if (validationError) {
        setAmountError(validationError)
        toast.warning(validationError)
        return
      }
    }

    if (isFareOverridden && overrideReason.trim().length < 5) {
      const msg = 'Please provide an override reason of at least 5 characters.'
      setOverrideReasonError(msg)
      toast.warning(msg)
      return
    }
    setOverrideReasonError(null)

    if (isCreditHeld) {
      const trimmedReason = creditOverrideReason.trim()
      if (trimmedReason.length < 5) {
        const msg = 'Please provide a credit override reason of at least 5 characters.'
        setReasonError(msg)
        toast.warning(msg)
        return
      }
      setReasonError(null)
    }

    setAmountError(null)
    if (selectedDriverId && needsOverride && !opsOverrideConfirm) {
      const msg = 'Please confirm the dispatch override for this driver.'
      setErrorMessage(msg)
      toast.warning(msg)
      return
    }
    const numericAmount = canEditFare ? Number(amount.trim()) : undefined

    try {
      if (isCreditHeld) {
        await creditDecisionMutation.mutateAsync({
          id: order.id,
          payload: {
            action: 'APPROVE',
            reason: creditOverrideReason.trim(),
            ...(numericAmount !== undefined && numericAmount > 0 ? { amount: numericAmount } : {}),
            ...(selectedDriverId ? { driverId: selectedDriverId } : {}),
            ...(selectedDriverId && needsOverride && opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
          },
        })
        toast.success(`Credit override approved for order ${order.orderCode || order.id}`)
      } else {
        await acceptMutation.mutateAsync({
          id: order.id,
          payload: {
            ...(numericAmount !== undefined ? { amount: numericAmount, fare: numericAmount } : {}),
            ...(isFareOverridden ? { note: overrideReason.trim() } : {}),
            driverId: selectedDriverId || undefined,
            ...(selectedDriverId && needsOverride && opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
          },
        })
        toast.success(`Order ${order.orderCode || order.id} accepted and approved`)
      }
      onClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to approve trip request.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-xs space-y-2 wrap-anywhere">
        <div className="flex justify-between gap-2">
          <span className="text-text-muted">Order Code:</span>
          <span className="font-medium text-text text-right">{order.orderCode}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-muted">Corporate Client:</span>
          <span className="font-bold text-text text-right">{order.companyName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-muted">Route:</span>
          <span className="font-medium text-text text-right">
            {order.pickupAddress.split(',')[0]} → {order.dropAddress.split(',')[0]}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-text-muted">
            {order.category === 'VEHICLE_CHANGE' ? 'Primary Vehicle:' : 'Vehicle Requested:'}
          </span>
          <span className="font-medium text-text text-right">
            {formatOrderVehicleSummary(order.vehicle, order.vehicleNeeded)}
          </span>
        </div>
        {order.category === 'VEHICLE_CHANGE' && (order.secondaryVehicle || order.draftVehicleData) && (
          <div className="flex justify-between gap-2">
            <span className="text-text-muted">Swap / Return Vehicle:</span>
            <span className="font-medium text-text text-right">
              {order.secondaryVehicle
                ? formatOrderVehicleSummary(order.secondaryVehicle)
                : order.draftVehicleData?.registrationNumber || 'Pending Verification'}
            </span>
          </div>
        )}
        {order.category === 'OTHER_WORKS' && order.workType && (
          <div className="flex justify-between gap-2">
            <span className="text-text-muted">Work Type:</span>
            <span className="font-medium text-text text-right">{order.workType}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-text-muted">Schedule & Distance:</span>
          <span className="font-medium text-text text-right">
            {order.scheduledDate} at {formatTime12h(order.scheduledTime)}
            {order.distanceKm > 0 ? ` • ${order.distanceKm} km` : ''}
          </span>
        </div>
      </div>

      {missingChartForAdmin && (
        <Alert variant="warning">
          No active client price chart matched this order. Please enter a manual fare amount.
        </Alert>
      )}

      {missingChartForOps && (
        <Alert variant="error">
          No active client price chart matched this order. Escalate to Admin or Accounts to approve with a manual fare.
        </Alert>
      )}

      <div>
        {!canEditFare ? (
          <div className="p-3 bg-gray-50 border border-border rounded-xl">
            <span className="text-[11px] font-semibold text-text-muted uppercase block">
              Agreed Fare Amount
            </span>
            <span className="text-xs text-text-muted font-mono mt-1 block">
              {isLoadingEstimate
                ? 'Checking Corporate Price Chart...'
                : missingChartForOps
                  ? 'Unavailable — No matching Client Price Chart'
                  : canViewPrices && baselineFare !== null
                    ? `₹${baselineFare.toLocaleString('en-IN')} (Client Price Chart)`
                    : '₹•••••• (Auto-calculated from Client Price Chart)'}
            </span>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              {estimate?.clientEstimate ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  {estimate.clientEstimate.source === 'COMPANY_CUSTOM'
                    ? 'Company Chart'
                    : 'Global Chart'}{' '}
                  • ₹{estimate.clientEstimate.estimatedFare.toLocaleString('en-IN')}
                </span>
              ) : isLoadingEstimate ? (
                <span className="text-[11px] text-text-muted">Calculating price chart estimate...</span>
              ) : (
                <span className="text-[11px] text-text-muted">Manual fare entry</span>
              )}

              {chartEstimatedFare !== null && isFareOverridden && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountOverride(null)
                    setOverrideReason('')
                    setOverrideReasonError(null)
                    setAmountError(null)
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset to ₹{chartEstimatedFare.toLocaleString('en-IN')}
                </button>
              )}
            </div>

            <Input
              id="amount"
              name="amount"
              label="Approved Fare Amount (₹) *"
              type="number"
              min="0.01"
              step="any"
              value={amount}
              onChange={(e) => {
                setAmountOverride(e.target.value)
                if (amountError) setAmountError(null)
              }}
              leftIcon={<span className="text-gray-500 font-bold text-sm">₹</span>}
              placeholder={isLoadingEstimate ? 'Calculating...' : 'Enter trip amount'}
              error={amountError || undefined}
              required
              autoFocus
            />
          </div>
        )}
      </div>

      {isFareOverridden && (
        <div>
          <label
            htmlFor="fare-override-reason"
            className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
          >
            Fare Override Reason <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="fare-override-reason"
            value={overrideReason}
            onChange={(e) => {
              setOverrideReason(e.target.value)
              if (overrideReasonError) setOverrideReasonError(null)
            }}
            placeholder="e.g. Approved extra detention charge with client SPOC"
            rows={2}
            error={overrideReasonError || undefined}
            required
          />
          <p className="text-[11px] text-text-muted mt-1">
            Required when changing the chart estimate (minimum 5 characters).
          </p>
        </div>
      )}

      <div>
        <label
          htmlFor="accept-order-driver"
          className="text-xs font-semibold uppercase tracking-wider text-text-muted block mb-1.5 flex items-center justify-between"
        >
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-primary" />
            Assign Driver (Optional)
          </span>
          <span className="text-[11px] text-text-muted font-normal normal-case">
            Can be assigned later in Trips
          </span>
        </label>
        <Select
          id="accept-order-driver"
          name="driverId"
          value={selectedDriverId}
          onChange={(val) => {
            setSelectedDriverId(val)
            setOpsOverrideConfirm(false)
            if (errorMessage) setErrorMessage(null)
          }}
          options={driverOptions}
          disabled={isLoadingDrivers || isSubmitting}
          searchable={drivers.length > 5}
          inlineMenu
          searchPlaceholder="Search driver..."
          placeholder="Leave Unassigned (Assign Later in Trips)"
          size="md"
        />
        <p className="text-[11px] text-text-muted mt-1">
          {isLoadingDrivers
            ? 'Loading available drivers from directory...'
            : selectedDriverId
              ? 'Order will be approved and allocated to this driver.'
              : 'Order will be approved as an unassigned trip in Trips Management.'}
        </p>
        {selectedDriverId && needsOverride && (
          <label className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 cursor-pointer">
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

      {canViewPrices && selectedDriverId && (
        <DriverPayoutPreviewCard
          estimate={estimate?.driverPayoutEstimate}
          isLoading={isLoadingEstimate}
        />
      )}

      {isCreditHeld && (
        <div>
          <label
            htmlFor="credit-override-reason"
            className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
          >
            Credit Override Reason <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="credit-override-reason"
            value={creditOverrideReason}
            onChange={(e) => {
              setCreditOverrideReason(e.target.value)
              if (reasonError) setReasonError(null)
            }}
            placeholder="e.g. Approved after director confirmation of incoming NEFT settlement"
            rows={3}
            error={reasonError || undefined}
            required
          />
          <p className="text-[11px] text-text-muted mt-1">
            Minimum 5 characters. Recorded in the credit override audit trail.
          </p>
        </div>
      )}

      <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-950">
          <span className="font-semibold">
            {isCreditHeld ? 'Credit Override Confirmation:' : 'Approval Confirmation:'}
          </span>
          <p className="text-[11px] text-emerald-800 mt-0.5 leading-snug">
            {isCreditHeld
              ? 'This order exceeded the company revolving credit limit. Approving records an Admin credit override and moves the order forward for dispatch.'
              : 'Approving this request confirms the booking for transit with the agreed commercial fare. The order will move to Accepted status and can be dispatched to an available driver in Trips Management.'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer inline-flex items-center gap-1.5"
          disabled={isSubmitting || missingChartForOps || (!canEditFare && isLoadingEstimate)}
        >
          <CheckCircle2 className="w-4 h-4" />
          {isSubmitting
            ? 'Approving...'
            : isCreditHeld
              ? 'Approve Credit Override'
              : 'Approve Request'}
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
      title="Approve Trip Request"
      description="Review order specifications, confirm commercial fare, and approve for transit"
    >
      <AcceptOrderForm key={order.id} order={order} onClose={onClose} onSuccess={onSuccess} />
    </Modal>
  )
}
