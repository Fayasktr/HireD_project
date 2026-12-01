import { useState, type FormEvent } from 'react'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import { useSignOffStatement } from '../Hooks/UseStatementQueries'
import { StatementLineItemsPreview } from './StatementLineItemsPreview'
import type { Statement } from '../Types'

interface SignOffStatementModalProps {
  isOpen: boolean
  onClose: () => void
  statement: Statement | null
}

export function SignOffStatementModal({ isOpen, onClose, statement }: SignOffStatementModalProps) {
  const [notes, setNotes] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const signOffMutation = useSignOffStatement()

  if (!statement) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    signOffMutation.mutate(
      {
        id: statement.id,
        payload: { notes: notes.trim() || undefined },
      },
      {
        onSuccess: () => {
          toast.success(`Statement ${statement.statementNumber} signed off and locked for 2nd verification`)
          onClose()
        },
        onError: (err: Error) => {
          const msg = err.message || 'Failed to sign off statement.'
          setErrorMessage(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Creator Sign-Off & Lock Draft">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </Alert>
        )}

        <div className="p-3.5 bg-indigo-50/60 border border-indigo-200 rounded-xl flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
          <div className="text-xs text-indigo-900 leading-relaxed">
            <p className="font-semibold">Two-Person Verification Rule (Step 1 of 2):</p>
            <p className="mt-0.5">
              By signing off statement <strong className="font-mono">{statement.statementNumber}</strong>, you certify that the trip line items and commission calculations have been checked. The statement will be locked into <span className="font-bold">Pending 2nd Verification</span>.
            </p>
          </div>
        </div>

        <div className="bg-page/70 p-3 rounded-xl border border-border text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-text-muted">Partner Company:</span>
            <span className="font-semibold text-text">{statement.companyName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Target Month:</span>
            <span className="font-mono text-text">{statement.month}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Total Trips:</span>
            <span className="font-medium text-text">{statement.tripsCount} trips</span>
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
        </div>

        {/* Trip Breakdown & Inspect Links Before Signing Off */}
        <StatementLineItemsPreview statement={statement} onNavigate={onClose} />

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Audit Sign-Off Memo (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g. Verified trip logs and fuel adjustments for October"
            className="w-full bg-page border border-border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={signOffMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-primary hover:bg-primary-hover text-white cursor-pointer"
            disabled={signOffMutation.isPending}
          >
            {signOffMutation.isPending ? 'Signing Off...' : 'Confirm Sign-Off'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
