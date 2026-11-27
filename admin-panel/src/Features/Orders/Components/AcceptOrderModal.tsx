import React, { useState, useMemo } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useAcceptOrder, useCreditDecision, useSuggestedDrivers } from '@/Features/Orders/Hooks/UseOrderQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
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
  const { canViewPrices } = usePriceVisibility()
  const isCreditHeld = order.status === 'HELD_FOR_CREDIT_APPROVAL'
  const initialAmount = (order.amount ?? order.fare) ? String(order.amount ?? order.fare) : ''
  const [amount, setAmount] = useState<string>(initialAmount)
  const [selectedDriverId, setSelectedDriverId] = useState<string>('')
  const [creditOverrideReason, setCreditOverrideReason] = useState<string>('')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const acceptMutation = useAcceptOrder()
  const creditDecisionMutation = useCreditDecision()
  const isSubmitting = acceptMutation.isPending || creditDecisionMutation.isPending
  const { data: drivers = [], isLoading: isLoadingDrivers } = useSuggestedDrivers()
  const driverOptions = useMemo(
    () => [
      { value: '', label: 'Leave Unassigned (Assign Later in Trips)' },
      ...drivers.map((drv) => {
        const vehicle = drv.vehiclePlate || drv.vehicleNumber || drv.vehicleModel
        return {
          value: drv.id,
          label: `${drv.fullName}${vehicle ? ` (${vehicle})` : ''}`,
        }
      }),
    ],
    [drivers]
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

    if (canViewPrices) {
      const validationError = validateAmount(amount)
      if (validationError) {
        setAmountError(validationError)
        toast.warning(validationError)
        return
      }
    }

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
    const numericAmount = canViewPrices
      ? Number(amount.trim())
      : (order.amount ?? order.fare ?? 0)

    try {
      if (isCreditHeld) {
        // approve credit-held orders via admin credit-decision endpoint
        await creditDecisionMutation.mutateAsync({
          id: order.id,
          payload: {
            action: 'APPROVE',
            reason: creditOverrideReason.trim(),
            ...(numericAmount > 0 ? { amount: numericAmount } : {}),
            ...(selectedDriverId ? { driverId: selectedDriverId } : {}),
          },
        })
        toast.success(`Credit override approved for order ${order.orderCode || order.id}`)
      } else {
        await acceptMutation.mutateAsync({
          id: order.id,
          payload: {
            amount: numericAmount,
            fare: numericAmount,
            driverId: selectedDriverId || undefined,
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

      {/* Approved Fare Amount */}
      <div>
        {!canViewPrices ? (
          <div className="p-3 bg-gray-50 border border-border rounded-xl">
            <span className="text-[11px] font-semibold text-text-muted uppercase block">
              Agreed Fare Amount
            </span>
            <span className="text-xs text-text-muted font-mono mt-1 block">
              ₹•••••• (Corporate Price Chart pre-applied — masked for Operations Executive)
            </span>
          </div>
        ) : (
          <Input
            id="amount"
            name="amount"
            label="Approved Fare Amount (₹) *"
            type="number"
            min="0.01"
            step="any"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              if (amountError) setAmountError(null)
            }}
            leftIcon={<span className="text-gray-500 font-bold text-sm">₹</span>}
            placeholder="Enter trip amount"
            error={amountError || undefined}
            required
            autoFocus
          />
        )}
      </div>

      {/* Driver Allocation Dropdown (Real Drivers from api/v1/admin/drivers) */}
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
          onChange={(val) => setSelectedDriverId(val)}
          options={driverOptions}
          disabled={isLoadingDrivers || isSubmitting}
          searchable={drivers.length > 5}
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
      </div>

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
          disabled={isSubmitting}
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
      title={`Approve Trip Request ${order.orderCode}`}
      description="Review order specifications, confirm commercial fare, and approve for transit"
      className="max-w-md"
    >
      <AcceptOrderForm order={order} onClose={onClose} onSuccess={onSuccess} />
    </Modal>
  )
}
