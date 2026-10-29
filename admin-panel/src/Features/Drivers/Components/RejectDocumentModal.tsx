import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useRejectDocument } from '../Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { AlertTriangle } from 'lucide-react'
import type { Driver, DriverDocumentItem } from '../Types'

interface RejectDocumentModalProps {
  driver: Driver | null
  documentItem: DriverDocumentItem | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface RejectDocumentFormProps {
  driver: Driver
  documentItem: DriverDocumentItem
  onClose: () => void
  onSuccess?: () => void
}

const RejectDocumentForm: React.FC<RejectDocumentFormProps> = ({
  driver,
  documentItem,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const rejectMutation = useRejectDocument()

  const documentLabel = `${documentItem.documentType.replace(/_/g, ' ')} (${documentItem.side})`

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!reason.trim() || reason.trim().length < 5) {
      setReasonError('Please provide a mandatory rejection reason of at least 5 characters.')
      toast.warning('Please provide a mandatory rejection reason of at least 5 characters.')
      return
    }

    setReasonError(null)
    setErrorMessage(null)
    try {
      await rejectMutation.mutateAsync({
        driverId: driver.id,
        documentType: documentItem.documentType,
        side: documentItem.side,
        rejectionReason: reason.trim(),
      })
      toast.delete(`Document ${documentLabel} rejected`)
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to reject document.')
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

      <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="text-xs text-rose-950">
          <span className="font-semibold">Rejection Feedback to Applicant:</span>
          <p className="text-[11px] text-rose-800 mt-0.5 leading-snug">
            Rejecting this document will notify <strong>{driver.fullName}</strong> on their driver mobile app to re-upload this specific document side.
          </p>
        </div>
      </div>

      <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-text-muted">Target Document:</span>
          <span className="font-semibold text-text">{documentLabel}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Original File:</span>
          <span className="font-mono text-text">{documentItem.originalFileName || 'Uploaded file'}</span>
        </div>
      </div>

      <div>
        <label htmlFor="rejectionReasonInput" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          Mandatory Rejection Justification <span className="text-rose-500">*</span>
        </label>
        <Textarea
          id="rejectionReasonInput"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (reasonError) setReasonError(null)
            if (errorMessage) setErrorMessage(null)
          }}
          placeholder="e.g. Back image is blurry and QR code is unreadable. Please upload a clear scan."
          rows={3}
          error={reasonError || undefined}
          required
          autoFocus
        />
        <p className="text-[11px] text-text-muted mt-1">
          Minimum 5 characters. Be clear and actionable so the applicant can correct it quickly.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={rejectMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer font-medium"
          disabled={rejectMutation.isPending || reason.trim().length < 5}
        >
          {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
        </Button>
      </div>
    </form>
  )
}

export const RejectDocumentModal: React.FC<RejectDocumentModalProps> = ({
  driver,
  documentItem,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!driver || !documentItem) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reject KYC Document"
      description={`Applicant: ${driver.fullName} (${driver.driverCode})`}
      className="max-w-md"
    >
      {isOpen && (
        <RejectDocumentForm
          key={`${driver.id}-${documentItem.documentType}-${documentItem.side}`}
          driver={driver}
          documentItem={documentItem}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
