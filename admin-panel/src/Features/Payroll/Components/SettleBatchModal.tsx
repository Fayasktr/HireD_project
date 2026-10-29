import { useState } from 'react'
import { Modal, Button, Textarea } from '@/Components/Ui'
import { CheckCircle2, ShieldCheck } from 'lucide-react'
import { toast } from '@/Store/UseToastStore'
import type { DriverSettlementItem } from '../Types'

interface SettleBatchModalProps {
  isOpen: boolean
  onClose: () => void
  selectedDrivers: DriverSettlementItem[]
  onConfirm: (payload: { driverIds: string[]; idempotencyKey: string; notes?: string }) => Promise<void>
  isSubmitting?: boolean
}

function generateIdempotencyKey(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8).toUpperCase() : `${Date.now()}`
  return `PAY-BATCH-${dateStr}-${rand}`
}

function SettleBatchModalContent({
  isOpen,
  onClose,
  selectedDrivers,
  onConfirm,
  isSubmitting = false,
}: SettleBatchModalProps) {
  const [notes, setNotes] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey)
  const [keyError, setKeyError] = useState<string | null>(null)

  const totalAmount = selectedDrivers.reduce((sum, d) => sum + d.pendingAmount, 0)
  const totalTrips = selectedDrivers.reduce((sum, d) => sum + d.eligibleTripsCount, 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!idempotencyKey.trim()) {
      setKeyError('Network idempotency key is required.')
      toast.warning('Network idempotency key is required.')
      return
    }
    if (selectedDrivers.length === 0) {
      toast.warning('No eligible drivers selected for disbursement.')
      return
    }
    setKeyError(null)

    await onConfirm({
      driverIds: selectedDrivers.map((d) => d.driverId),
      idempotencyKey: idempotencyKey.trim(),
      notes: notes.trim() || undefined,
    })
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Disperse Driver Settlement Batch"
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="text-sm">
            <span className="font-semibold text-foreground">US-077 Commercial Settlement Rule:</span>{' '}
            <span className="text-foreground-muted">
              Driver payouts are aggregated into an immutable disbursement batch with mathematical
              integer-cent penny conservation. Replay duplicate requests will return idempotent 200 responses.
            </span>
          </div>
        </div>

        {/* Financial Summary */}
        <div className="grid grid-cols-3 gap-3 bg-surface-muted/50 p-4 rounded-xl border border-border">
          <div>
            <div className="text-xs text-foreground-muted">Selected Drivers</div>
            <div className="text-lg font-bold text-foreground mt-0.5 font-mono">
              {selectedDrivers.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-foreground-muted">Eligible Trips</div>
            <div className="text-lg font-bold text-foreground mt-0.5 font-mono">
              {totalTrips}
            </div>
          </div>
          <div>
            <div className="text-xs text-foreground-muted">Disbursement Pool</div>
            <div className="text-lg font-bold text-emerald-600 mt-0.5 font-mono">
              ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Selected Drivers List Preview */}
        <div>
          <label className="block text-xs font-semibold text-foreground-muted uppercase tracking-wider mb-2">
            Disbursement Breakdown ({selectedDrivers.length} Recipients)
          </label>
          <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y divide-border">
            {selectedDrivers.map((d) => (
              <div key={d.driverId} className="px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-foreground">{d.driverName}</span>
                  <span className="text-foreground-muted ml-2">({d.driverCode})</span>
                </div>
                <div className="font-mono font-semibold text-foreground">
                  ₹{d.pendingAmount.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Idempotency Key */}
        <div>
          <label className="block text-xs font-semibold text-foreground-muted uppercase tracking-wider mb-1.5">
            Network Idempotency Key
          </label>
          <input
            type="text"
            value={idempotencyKey}
            onChange={(e) => {
              setIdempotencyKey(e.target.value)
              if (keyError) setKeyError(null)
            }}
            required
            className={`w-full px-3 py-2 bg-surface border rounded-lg text-xs font-mono focus:ring-1 focus:ring-primary focus:border-primary ${
              keyError ? 'border-danger' : 'border-border'
            }`}
          />
          {keyError && (
            <p className="mt-1.5 text-xs font-medium text-danger-text">{keyError}</p>
          )}
        </div>

        {/* Audit Notes */}
        <div>
          <Textarea
            label="Settlement Audit Notes (Optional)"
            placeholder="e.g. Weekly driver earnings settlement approved by finance team..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || selectedDrivers.length === 0}
            className="flex items-center gap-2"
          >
            {isSubmitting ? (
              'Processing Disbursement...'
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm & Disperse ₹{totalAmount.toFixed(2)}</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function SettleBatchModal(props: SettleBatchModalProps) {
  if (!props.isOpen) return null
  return <SettleBatchModalContent {...props} />
}
