import React, { useState } from 'react'
import { AlertTriangle, Phone } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import type { DriverConcernItem } from '../Types'

interface RejectConcernModalProps {
  concern: DriverConcernItem | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (id: string, reason: string) => Promise<void>
  isSubmitting?: boolean
}

export const RejectConcernModal: React.FC<RejectConcernModalProps> = ({
  concern,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
}) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!concern) return null

  const isEmergency = concern.type === 'EMERGENCY'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = reason.trim()
    if (!trimmed) {
      setError('A rejection reason is mandatory.')
      return
    }
    if (trimmed.length < 3) {
      setError('Please provide at least 3 characters for the rejection reason.')
      return
    }

    try {
      await onConfirm(concern.id, trimmed)
      setReason('')
      setError(null)
      onClose()
    } catch {
      setError('Failed to reject concern. Please try again.')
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
      title={isEmergency ? 'Decline / Reject Emergency Distress Incident' : 'Reject Scheduled Trip Leave Concern'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Incident / Trip Context Banner */}
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2 ${
            isEmergency
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Trip: {concern.tripCode}</span>
            </span>
            <span className="px-2 py-0.5 rounded uppercase text-[10px] tracking-wider bg-surface border border-border">
              {concern.type.replace('_', ' ')}
            </span>
          </div>

          <p className="text-text">
            <span className="font-semibold text-text-muted">Driver: </span>
            {concern.driver.fullName} ({concern.driver.vehicleNumber})
          </p>

          <div className="flex items-center gap-2 pt-1 border-t border-border/50">
            <span className="text-text-muted font-semibold">Contact:</span>
            <a
              href={`tel:${concern.driver.phone}`}
              className="inline-flex items-center gap-1 text-primary hover:underline font-bold"
            >
              <Phone className="w-3 h-3" />
              <span>{concern.driver.phone}</span>
            </a>
          </div>

          <p className="text-text-muted pt-1">
            <span className="font-semibold text-text">Driver's reported reason: </span>
            {concern.reason.replace(/_/g, ' ')} — {concern.description}
          </p>
        </div>

        {/* Rejection Reason Textarea */}
        <div className="space-y-1.5">
          <label htmlFor="rejection-reason" className="block text-xs font-bold text-text">
            Rejection Reason / Operational Justification <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="rejection-reason"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (error) setError(null)
            }}
            placeholder={
              isEmergency
                ? 'e.g. Incident verified and cleared by on-call supervisor. Driver instructed to resume delivery route.'
                : 'e.g. Relief driver unavailable for this time window. Driver requested to complete scheduled assignment.'
            }
            className="w-full text-xs p-3 rounded-xl border border-border bg-surface text-text focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            disabled={isSubmitting}
            autoFocus
          />
          {error && <p className="text-[11px] font-semibold text-rose-500">{error}</p>}
          <p className="text-[10px] text-text-muted">
            This justification will be recorded on the trip audit trail and visible in reports.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-xs font-semibold h-8 px-3"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !reason.trim()}
            className="text-xs font-semibold h-8 px-4 bg-rose-600 hover:bg-rose-700 text-white"
          >
            {isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
