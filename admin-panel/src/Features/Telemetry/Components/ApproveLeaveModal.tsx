import React from 'react'
import { Calendar, UserCheck, Phone, CheckCircle2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import type { DriverConcernItem } from '../Types'

interface ApproveLeaveModalProps {
  concern: DriverConcernItem | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (concern: DriverConcernItem) => Promise<void>
  isSubmitting?: boolean
}

export const ApproveLeaveModal: React.FC<ApproveLeaveModalProps> = ({
  concern,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
}) => {
  if (!concern) return null

  const handleConfirm = async () => {
    await onConfirm(concern)
    onClose()
  }

  const formattedDate = new Date(concern.route.scheduledAt).toLocaleString('en-IN', { hour12: true })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Approve Driver Leave / Pre-Trip Concern"
    >
      <div className="space-y-4">
        {/* Reassignment notice */}
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-900 dark:text-indigo-200 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <UserCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Driver Reassignment Next Step</span>
          </div>
          <p className="pl-6 text-text-muted">
            Approving this leave will excuse driver <strong className="text-text">{concern.driver.fullName}</strong> from{' '}
            trip <strong className="text-text">{concern.tripCode}</strong>. Once approved, you can immediately reassign this trip to an available replacement driver.
          </p>
        </div>

        {/* Trip & Driver Context Summary */}
        <div className="p-3.5 rounded-xl bg-surface border border-border text-xs space-y-2.5">
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5 text-text">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>Trip: {concern.tripCode}</span>
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
              {concern.reason.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-border/60">
            <div>
              <span className="text-text-muted font-medium">Driver: </span>
              <span className="font-semibold text-text">{concern.driver.fullName}</span>
              <span className="text-text-muted"> ({concern.driver.driverCode})</span>
            </div>
            <div>
              <span className="text-text-muted font-medium">Scheduled: </span>
              <span className="font-semibold text-text">{formattedDate}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-border/60">
            <span className="text-text-muted font-medium">Driver Contact:</span>
            <a
              href={`tel:${concern.driver.phone}`}
              className="inline-flex items-center gap-1 text-primary hover:underline font-bold"
            >
              <Phone className="w-3 h-3" />
              <span>{concern.driver.phone}</span>
            </a>
          </div>

          <div className="pt-1 border-t border-border/60">
            <p className="text-text-muted">
              <span className="font-medium text-text">Reported Reason: </span>
              &ldquo;{concern.description}&rdquo;
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="cursor-pointer"
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Approving Leave...' : 'Approve Leave & Proceed to Reassign'}</span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}
