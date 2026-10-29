import React from 'react'
import { ShieldAlert, AlertTriangle, Phone, CheckCircle2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import type { DriverConcernItem } from '../Types'

interface AcceptIncidentModalProps {
  concern: DriverConcernItem | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (concern: DriverConcernItem) => Promise<void>
  isSubmitting?: boolean
}

export const AcceptIncidentModal: React.FC<AcceptIncidentModalProps> = ({
  concern,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
}) => {
  if (!concern) return null

  const handleConfirm = async () => {
    await onConfirm(concern)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Accept Emergency Distress Incident"
    >
      <div className="space-y-4">
        {/* Warning banner explaining closure */}
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Trip Closure Notice</span>
          </div>
          <p className="pl-6 text-text-muted">
            Accepting this emergency concern will officially mark the ongoing trip as{' '}
            <strong className="text-text">Closed (CLOSED)</strong> and its associated order as{' '}
            <strong className="text-text">Completed (COMPLETED)</strong> due to the reported emergency incident.
          </p>
        </div>

        {/* Trip & Driver Context Summary */}
        <div className="p-3.5 rounded-xl bg-surface border border-border text-xs space-y-2.5">
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5 text-text">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Trip: {concern.tripCode}</span>
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-600 border border-rose-500/20">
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
              <span className="text-text-muted font-medium">Vehicle: </span>
              <span className="font-semibold text-text">{concern.driver.vehicleNumber}</span>
              <span className="text-text-muted"> ({concern.driver.vehicleType})</span>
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
              <span className="font-medium text-text">Reported Emergency: </span>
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
            <span>{isSubmitting ? 'Closing Trip...' : 'Confirm & Close Trip'}</span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}

