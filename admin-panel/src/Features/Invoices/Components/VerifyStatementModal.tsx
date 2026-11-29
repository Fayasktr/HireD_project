import { useState, type FormEvent } from 'react'
import { ShieldCheck, ShieldAlert, AlertCircle, CheckCircle2, XCircle } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useVerifyStatement } from '../Hooks/UseStatementQueries'
import { StatementLineItemsPreview } from './StatementLineItemsPreview'
import type { Statement } from '../Types'

interface VerifyStatementModalProps {
  isOpen: boolean
  onClose: () => void
  statement: Statement | null
}

export function VerifyStatementModal({ isOpen, onClose, statement }: VerifyStatementModalProps) {
  const currentAdmin = useAuthStore((state) => state.admin)
  const [action, setAction] = useState<'APPROVE' | 'REJECT'>('APPROVE')
  const [notes, setNotes] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [notesError, setNotesError] = useState<string | null>(null)

  const verifyMutation = useVerifyStatement()

  if (!statement) return null

  // Dual-admin separation of duty invariant: first approver / creator cannot perform second review or rejection
  const isFirstApprover = Boolean(
    currentAdmin && (
      (statement.firstApproverAdminId && currentAdmin.id === statement.firstApproverAdminId) ||
      (statement.creatorAdminId && currentAdmin.id === statement.creatorAdminId)
    )
  )

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (isFirstApprover) {
      const msg = 'Dual-admin governance violation: First approver cannot perform secondary verification or rejection. Two-person rule enforced.'
      setErrorMessage(msg)
      toast.warning(msg)
      return
    }

    if (action === 'REJECT' && !notes.trim()) {
      const msg = 'Please provide an audit rejection reason explaining what needs revision.'
      setNotesError(msg)
      toast.warning(msg)
      return
    }
    setNotesError(null)

    verifyMutation.mutate(
      {
        id: statement.id,
        payload: { action, notes: notes.trim() || undefined },
      },
      {
        onSuccess: () => {
          if (action === 'APPROVE') {
            toast.success(`Statement ${statement.statementNumber} approved and published`)
          } else {
            toast.delete(`Statement ${statement.statementNumber} rejected back to draft`)
          }
          onClose()
        },
        onError: (err: Error) => {
          const msg = err.message || 'Verification failed.'
          setErrorMessage(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Two-Person Verification Audit (Step 2 of 2)">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </Alert>
        )}

        {isFirstApprover ? (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-relaxed">
              <p className="font-bold">Dual-Admin Separation of Duty Guard:</p>
              <p className="mt-0.5">
                You signed off on this statement as its creator or initial reviewer (<span className="font-mono">{statement.firstApproverAdminEmail || statement.creatorAdminEmail || 'first approver'}</span>). The two-person verification rule mandates that a secondary administrator perform the audit, approval, or rejection.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Authorized as secondary verifier (<span className="font-semibold">{currentAdmin?.email}</span>).
            </span>
          </div>
        )}

        {/* Statement Summary Card */}
        <div className="bg-page/70 p-3 rounded-xl border border-border text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-text-muted">Statement #:</span>
            <span className="font-mono font-bold text-text">{statement.statementNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Partner Company:</span>
            <span className="font-semibold text-text">{statement.companyName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Target Month:</span>
            <span className="font-mono text-text">{statement.month}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Total Bill Amount:</span>
            <span className="font-bold text-text">
              ₹{(
                Number(statement.totalTripAmount || 0) +
                Number(statement.invoiceTotal != null ? statement.invoiceTotal - statement.totalTripAmount : statement.totalExpenses ?? 0)
              ).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Creator Admin:</span>
            <span className="font-medium text-text">{statement.creatorAdminEmail || statement.creatorAdminId}</span>
          </div>
        </div>

        {/* Trip Breakdown & Inspect Links Before Approving */}
        <StatementLineItemsPreview statement={statement} onNavigate={onClose} />

        {/* Action Decision Toggle */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
            Verification Decision
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAction('APPROVE')}
              className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                action === 'APPROVE'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 shadow-2xs ring-2 ring-emerald-500/20'
                  : 'border-border bg-page text-text-muted hover:border-emerald-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Approve Statement
            </button>
            <button
              type="button"
              onClick={() => setAction('REJECT')}
              className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                action === 'REJECT'
                  ? 'border-rose-500 bg-rose-50 text-rose-800 shadow-2xs ring-2 ring-rose-500/20'
                  : 'border-border bg-page text-text-muted hover:border-rose-300'
              }`}
            >
              <XCircle className="w-4 h-4 text-rose-600" />
              Reject to Draft
            </button>
          </div>
        </div>

        {/* Audit Notes / Rejection Reason */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            {action === 'REJECT' ? 'Rejection Reason (Required)' : 'Verification Audit Notes (Optional)'}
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
                ? 'Detail the discrepancy or reason for returning this draft to the creator...'
                : 'Audited fares, driver payouts, and line items against partner agreement'
            }
            className={`w-full bg-page border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none ${
              notesError ? 'border-danger' : 'border-border'
            }`}
          />
          {notesError && (
            <p className="mt-1.5 text-xs font-medium text-danger-text">{notesError}</p>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={verifyMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            className={
              action === 'APPROVE'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                : 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
            }
            disabled={verifyMutation.isPending || isFirstApprover}
          >
            {verifyMutation.isPending
              ? 'Recording Audit...'
              : action === 'APPROVE'
                ? 'Approve & Mark Verified'
                : 'Reject & Return to Draft'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
