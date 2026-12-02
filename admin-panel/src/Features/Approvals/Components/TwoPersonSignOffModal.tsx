import { useState, type FormEvent } from 'react'
import { ShieldCheck, ShieldAlert, AlertCircle, CheckCircle2, XCircle, FileText } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { ApprovalBadge } from './ApprovalBadge'
import { formatRoleLabel, type ApprovalItem } from '../Types'
import { formatPayloadLabel, formatPayloadEntry } from '../Utils/FormatPayload'

export interface TwoPersonSignOffModalProps {
  isOpen: boolean
  onClose: () => void
  item: ApprovalItem | null
  onSignOff: (action: 'APPROVE' | 'REJECT', notes?: string) => Promise<void> | void
  isSubmitting?: boolean
}

/**
 * Universal Two-Person Maker-Checker Sign-Off Modal (PRD FR-103, FR-1106, FR-1202).
 * Enforces dual-control invariant: Creator (Maker) cannot act as Checker.
 */
export function TwoPersonSignOffModal({
  isOpen,
  onClose,
  item,
  onSignOff,
  isSubmitting = false,
}: TwoPersonSignOffModalProps) {
  const currentAdmin = useAuthStore((state) => state.admin)
  const [action, setAction] = useState<'APPROVE' | 'REJECT'>('APPROVE')
  const [notes, setNotes] = useState('')
  const [notesError, setNotesError] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!isOpen || !item) return null

  const isCheckerStage = item.status === 'PENDING_CHECKER'
  // Invariant: The maker/creator cannot approve their own item at the checker stage
  const isMaker = Boolean(currentAdmin?.id && currentAdmin.id === item.makerId)
  const isSelfApprovalBlocked = isCheckerStage && isMaker

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (action === 'APPROVE' && isSelfApprovalBlocked) {
      setErrorMessage(
        'Dual-control rule enforced: As the creator of this record, you cannot verify it. Another administrator must sign off.'
      )
      return
    }

    if (action === 'REJECT' && !notes.trim()) {
      setNotesError('A mandatory rejection reason is required for audit logs.')
      return
    }

    setNotesError(null)
    try {
      await onSignOff(action, notes.trim() || undefined)
      onClose()
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Failed to complete approval sign-off.'
      setErrorMessage(errMessage)
    }
  }

  const payload = (
    item.rawRecord?.payloadJson && typeof item.rawRecord.payloadJson === 'object'
      ? item.rawRecord.payloadJson
      : {}
  ) as Record<string, unknown>
  const payloadEntries = Object.entries(payload)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isCheckerStage
          ? 'Dual-Admin Sign-Off (Step 2 of 2)'
          : 'Maker Sign-Off & Lock Draft (Step 1 of 2)'
      }
      description="Two-person separation of duty verification."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </Alert>
        )}

        {/* Dual Control Invariant Notice */}
        {isSelfApprovalBlocked ? (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 leading-relaxed">
              <p className="font-bold">Dual-Admin Separation of Duty Violation</p>
              <p className="mt-0.5">
                You created this record as <span className="font-semibold">{item.makerName}</span>.
                The two-person rule strictly forbids creators from approving their own entries.
                Please assign or notify another administrator to complete the sign-off.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
            <div className="text-xs text-indigo-900 leading-relaxed">
              <p className="font-semibold">
                {isCheckerStage ? 'Secondary Independent Review' : 'Creator Sign-Off & Lock'}
              </p>
              <p className="mt-0.5">
                {isCheckerStage
                  ? 'As an independent reviewer, certify that you have audited the line items, distance/GPS data, and financial computations.'
                  : 'By signing off, this draft will be locked and routed to the secondary reviewer queue.'}
              </p>
            </div>
          </div>
        )}

        {/* Summary Card */}
        <div className="bg-surface-muted/60 p-3 rounded-xl border border-border text-xs space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="text-text-muted">Entity:</span>
            <span className="font-semibold text-text">{item.title}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-muted">Target:</span>
            <span className="font-semibold text-text">{item.entityReference}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-muted">Status:</span>
            <ApprovalBadge status={item.status} />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-text-muted">Initiated By:</span>
            <span className="text-text font-medium">
              {item.makerName} ({formatRoleLabel(item.makerRole)})
            </span>
          </div>
          {item.financialAmount !== undefined && (
            <div className="flex justify-between items-center pt-1 border-t border-border/60">
              <span className="text-text-muted">Commercial Value:</span>
              <span className="font-bold text-text">
                <MaskedAmount amount={item.financialAmount} showLockIcon />
              </span>
            </div>
          )}
        </div>

        {/* Keep submitted payload details visible during sign-off */}
        {payloadEntries.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              <FileText className="w-3.5 h-3.5" />
              <span>Submitted Payload Details</span>
            </div>
            <div className="bg-surface-muted/70 border border-border rounded-xl divide-y divide-border/60 text-xs max-h-36 overflow-y-auto">
              {payloadEntries.map(([key, value]) => (
                <div key={key} className="px-3 py-1.5 flex items-start justify-between gap-4">
                  <span className="text-text-muted font-medium shrink-0">
                    {formatPayloadLabel(key)}
                  </span>
                  <span className="font-semibold text-text text-right break-words">
                    {formatPayloadEntry(key, value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Toggle (Approve vs Reject) for Checker Stage */}
        {isCheckerStage && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAction('APPROVE')}
              disabled={isSelfApprovalBlocked}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                action === 'APPROVE'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                  : 'border-border bg-surface text-text-muted hover:bg-surface-muted'
              } ${isSelfApprovalBlocked ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{item.rawRecord?.reviewStage === 'ADMIN_CONFIRMATION' ? 'Confirm share'
                : item.rawRecord?.reviewStage === 'LEAD_HEAD_SIGN_OFF' ? 'Give final sign-off' : 'Verify & Approve'}</span>
            </button>
            <button
              type="button"
              onClick={() => setAction('REJECT')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                action === 'REJECT'
                  ? 'border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-500/20'
                  : 'border-border bg-surface text-text-muted hover:bg-surface-muted'
              }`}
            >
              <XCircle className="w-4 h-4 text-rose-600" />
              <span>Reject / Return</span>
            </button>
          </div>
        )}

        {/* Audit Notes Textarea */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Audit Memo / Reason {action === 'REJECT' && <span className="text-rose-500">*</span>}
          </label>
          <textarea
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              if (notesError) setNotesError(null)
            }}
            rows={2}
            placeholder={
              action === 'REJECT'
                ? 'Mandatory: explain why this submission requires revision...'
                : 'Optional audit note...'
            }
            className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          />
          {notesError && <p className="text-[11px] text-rose-600 mt-1">{notesError}</p>}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || (action === 'APPROVE' && isSelfApprovalBlocked)}
            loading={isSubmitting}
            className={
              action === 'REJECT'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-primary hover:bg-primary-hover text-white'
            }
          >
            {action === 'REJECT'
              ? 'Confirm Rejection'
              : isCheckerStage
                ? 'Confirm Verification'
                : 'Sign-Off & Lock'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
