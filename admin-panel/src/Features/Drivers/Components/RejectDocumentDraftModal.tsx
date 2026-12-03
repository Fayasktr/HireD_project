import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { toast } from '@/Store/UseToastStore'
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
  isOpen,
  onClose,
  initialReason = '',
  onConfirm,
}) => {
  const [reason, setReason] = useState<string>(initialReason)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [prevOpenKey, setPrevOpenKey] = useState<string>('')

  const openKey = isOpen && slot ? `${slot.type}:${slot.side}:${initialReason}` : ''
  if (openKey && openKey !== prevOpenKey) {
    setPrevOpenKey(openKey)
    setReason(initialReason)
    setReasonError(null)
  } else if (!openKey && prevOpenKey) {
    setPrevOpenKey('')
  }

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
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reject KYC Document"
      description={`${driver.fullName} · ${documentLabel}`}
      className="max-w-sm"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="rejectionDraftReasonInput" className="block text-xs font-semibold text-text mb-1.5">
            Rejection Reason <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="rejectionDraftReasonInput"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (reasonError) setReasonError(null)
            }}
            placeholder="e.g. Image is blurry or cut off. Please re-upload."
            rows={3}
            error={reasonError || undefined}
            required
            autoFocus
          />
          <p className="text-[11px] text-text-muted mt-1">
            Minimum 3 characters — shown to the driver.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2.5 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            className="!bg-[#B91C1C] hover:!bg-[#991B1B] text-white font-semibold shadow-xs"
            disabled={reason.trim().length < 5}
          >
            Confirm Rejection
          </Button>
        </div>
      </form>
    </Modal>
  )
}
