import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { toast } from '@/Store/UseToastStore'
import { AlertTriangle } from 'lucide-react'
import type { Driver, DriverDocumentItem, DriverDocumentType, DriverDocumentSide } from '../Types'

interface RejectDocumentDraftModalProps {
  driver: Driver | null
  slot: {
    type: DriverDocumentType
    side: DriverDocumentSide
    label: string
  } | null
  documentItem?: DriverDocumentItem | null
  isOpen: boolean
  onClose: () => void
  initialReason?: string
  onConfirm: (reason: string) => void
}

export const RejectDocumentDraftModal: React.FC<RejectDocumentDraftModalProps> = ({
  driver,
  slot,
  documentItem,
  isOpen,
  onClose,
  initialReason = '',
  onConfirm,
}) => {
  const [reason, setReason] = useState<string>(initialReason)
  const [reasonError, setReasonError] = useState<string | null>(null)

  if (!driver || !slot) return null

  const documentLabel = slot.label

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!reason.trim() || reason.trim().length < 3) {
      setReasonError('Please provide a mandatory rejection reason of at least 3 characters.')
      toast.warning('Please provide a mandatory rejection reason of at least 3 characters.')
      return
    }

    if (reason.trim().length > 1000) {
      setReasonError('Rejection reason cannot exceed 1000 characters.')
      return
    }

    setReasonError(null)
    onConfirm(reason.trim())
    toast.info(`Marked ${documentLabel} as Rejected (Draft)`)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reject KYC Document"
      description={`Applicant: ${driver.fullName} (${driver.driverCode})`}
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-950">
            <span className="font-semibold">Rejection Feedback to Applicant:</span>
            <p className="text-[11px] text-rose-800 mt-0.5 leading-snug">
              This reason will be sent to <strong>{driver.fullName}</strong> on their driver mobile app when you submit the batch review.
            </p>
          </div>
        </div>

        <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-text-muted">Target Document:</span>
            <span className="font-semibold text-text">{documentLabel}</span>
          </div>
          {documentItem?.originalFileName && (
            <div className="flex justify-between">
              <span className="text-text-muted">Uploaded File:</span>
              <span className="font-mono text-text">{documentItem.originalFileName}</span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="rejectionDraftReasonInput" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Mandatory Rejection Justification <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="rejectionDraftReasonInput"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (reasonError) setReasonError(null)
            }}
            placeholder="e.g. Back image is blurry and QR code is unreadable. Please upload a clear photo scan."
            rows={3}
            error={reasonError || undefined}
            required
            autoFocus
          />
          <p className="text-[11px] text-text-muted mt-1">
            Minimum 3 characters (max 1000). Be clear and actionable so the applicant can correct it quickly.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer font-medium"
            disabled={reason.trim().length < 5}
          >
            Confirm Rejection
          </Button>
        </div>
      </form>
    </Modal>
  )
}
