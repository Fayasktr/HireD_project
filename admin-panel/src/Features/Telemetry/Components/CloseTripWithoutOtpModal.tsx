import React, { useState } from 'react'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import type { LiveTrip } from '../Types'

interface CloseTripWithoutOtpModalProps {
  trip: LiveTrip | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (reason: string) => Promise<void>
  isSubmitting?: boolean
}

const COMMON_REASONS = [
  'Consignee verbal handover confirmation via dispatch call',
  'Driver mobile handset battery drained / device malfunction',
  'Roadside vehicle breakdown with verified cargo offload',
  'Customer unable to receive SMS / technical OTP gateway outage',
]

export const CloseTripWithoutOtpModal: React.FC<CloseTripWithoutOtpModalProps> = ({
  trip,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
}) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!trip) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = reason.trim()
    if (!trimmed) {
      setError('An operational justification is required to close a trip without OTP.')
      return
    }
    if (trimmed.length < 5) {
      setError('Please provide at least 5 characters for the justification.')
      return
    }

    try {
      await onConfirm(trimmed)
      setReason('')
      setError(null)
      onClose()
    } catch {
      setError('Failed to close trip without OTP. Please try again.')
    }
  }

  const handleClose = () => {
    setReason('')
    setError(null)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Close Trip Without Consignee OTP"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Warning Banner */}
        <div className="p-3.5 rounded-xl border bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-300 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Manual Operational Override Warning</span>
          </div>
          <p className="text-text-muted leading-relaxed">
            You are manually closing trip <span className="font-mono font-bold text-text">{trip.code}</span> without customer delivery OTP verification. This action marks the order as delivered, records a compliance bypass log, and releases driver <span className="font-semibold text-text">{trip.driver?.fullName || 'Assigned Driver'}</span>.
          </p>
        </div>

        {/* Quick Context Dossier */}
        <div className="p-3 rounded-xl bg-page border border-border text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-text-muted">Trip Code:</span>
            <span className="font-mono font-bold text-text">{trip.code}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Order:</span>
            <span className="font-mono font-medium text-text">{trip.orderCode}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Assigned Driver:</span>
            <span className="font-semibold text-text">
              {trip.driver?.fullName} ({trip.driver?.vehicleNumber})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Destination:</span>
            <span
              className="text-text truncate max-w-[220px]"
              title={trip.destination?.address}
            >
              {trip.destination?.address || 'Destination Hub'}
            </span>
          </div>
        </div>

        {/* Quick select templates */}
        <div>
          <label className="block text-xs font-semibold text-text-muted mb-1.5">
            Quick Reasons:
          </label>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setReason(r)
                  setError(null)
                }}
                className="text-[11px] px-2 py-1 rounded-lg border border-border bg-surface hover:bg-page text-text-muted hover:text-text transition-colors cursor-pointer text-left"
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Justification Textarea */}
        <div>
          <label
            htmlFor="close-trip-reason"
            className="block text-xs font-semibold text-text mb-1.5"
          >
            Operational Justification / Reason <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="close-trip-reason"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Document why consignee OTP was bypassed (e.g. consignee phoned in receipt)..."
            className="w-full text-xs p-3 rounded-xl border border-border bg-page text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          />
          {error && <p className="text-xs text-rose-500 mt-1 font-medium">{error}</p>}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
            className="h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !reason.trim()}
            className="h-9 px-4 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Closing Trip...' : 'Confirm & Close Without OTP'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
