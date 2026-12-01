import React, { useState } from 'react'
import { AlertCircle, IndianRupee, ShieldAlert } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { useEditTripAmount } from '../Hooks/UseTripQueries'
import type { EditTripAmountResponse, Trip } from '../Types'

interface EditTripAmountModalProps {
  trip: Trip
  isOpen: boolean
  onClose: () => void
  onSuccess?: (result: EditTripAmountResponse) => void
}

export const EditTripAmountModal: React.FC<EditTripAmountModalProps> = ({
  trip,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [tripAmount, setTripAmount] = useState<string>(String(trip.tripAmount ?? 0))
  const [reason, setReason] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const editAmountMutation = useEditTripAmount()

  if (!isOpen) return null

  const isAmountLocked = trip.isAmountEditable === false

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (isAmountLocked) {
      setErrorMessage(
        trip.amountEditLockReason ||
          'Trip amount is locked because it is included in a submitted statement or invoice.',
      )
      return
    }

    const parsedAmount = Number(tripAmount)
    if (tripAmount.trim() === '' || Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setErrorMessage('Please enter a valid non-negative trip amount (₹).')
      return
    }

    if (reason.trim().length < 5) {
      setErrorMessage('Audit reason is mandatory (minimum 5 characters).')
      return
    }

    try {
      const res = await editAmountMutation.mutateAsync({
        id: trip.id,
        payload: {
          tripAmount: parsedAmount,
          reason: reason.trim(),
        },
      })
      toast.success(`Trip amount updated to ₹${res.tripAmount.toLocaleString('en-IN')}`)
      onSuccess?.(res)
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update trip amount.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Trip Amount — ${trip.tripCode}`}
      description="Accounts & Admin client fare adjustment (FR-1102). Logged with full audit history."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

        {isAmountLocked && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {trip.amountEditLockReason ||
                'This trip is already included in a submitted statement or invoice and its amount is locked.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 p-3 bg-page rounded-xl border border-border text-xs">
          <div>
            <span className="text-[10px] font-semibold text-text-muted uppercase block">
              Current Client Fare
            </span>
            <p className="font-mono font-bold text-text text-sm mt-0.5">
              ₹{Number(trip.tripAmount ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-semibold text-text-muted uppercase block">
              Driver Payout (Separate)
            </span>
            <p className="font-mono font-bold text-emerald-700 text-sm mt-0.5">
              ₹{Number(trip.driverShareAmount ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="p-2.5 bg-purple-50/70 border border-purple-200 rounded-xl flex items-start gap-2 text-[11px] text-purple-900">
          <ShieldAlert className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <span>
            Per PRD FR-1003 & FR-1204, editing client fare keeps driver payout separate and automatically syncs B2B revolving credit.
          </span>
        </div>

        <div>
          <label htmlFor="edit-trip-amount-input" className="text-xs font-semibold text-text block mb-1">
            New Client Trip Amount (₹) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <IndianRupee className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="edit-trip-amount-input"
              type="number"
              min={0}
              step="0.01"
              required
              value={tripAmount}
              onChange={(e) => setTripAmount(e.target.value)}
              disabled={isAmountLocked}
              className="pl-8 font-mono"
            />
          </div>
        </div>

        <div>
          <label htmlFor="edit-trip-amount-reason" className="text-xs font-semibold text-text block mb-1">
            Mandatory Audit Reason <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="edit-trip-amount-reason"
            rows={2}
            required
            placeholder="e.g. Approved toll reimbursement & client rate reconciliation..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isAmountLocked}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={editAmountMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isAmountLocked || editAmountMutation.isPending}
            className="bg-primary hover:bg-primary-dark text-white cursor-pointer"
          >
            {editAmountMutation.isPending ? 'Updating Amount...' : 'Save Trip Amount'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
