import { useState, type FormEvent } from 'react'
import { Send, AlertCircle, Mail } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import { usePublishStatement } from '../Hooks/UseStatementQueries'
import type { Statement } from '../Types'

interface PublishStatementModalProps {
  isOpen: boolean
  onClose: () => void
  statement: Statement | null
}

export function PublishStatementModal({ isOpen, onClose, statement }: PublishStatementModalProps) {
  const [notes, setNotes] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const publishMutation = usePublishStatement()

  if (!statement) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    publishMutation.mutate(
      {
        id: statement.id,
        payload: { notes: notes.trim() || undefined },
      },
      {
        onSuccess: () => {
          toast.success(`Statement ${statement.statementNumber} published to client portal`)
          onClose()
        },
        onError: (err: Error) => {
          const msg = err.message || 'Failed to publish statement.'
          setErrorMessage(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Publish Statement to Client Portal">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </Alert>
        )}

        <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl flex items-start gap-3">
          <Send className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-950 leading-relaxed">
            <p className="font-semibold">Publication Notice (Dual Verification Complete):</p>
            <p className="mt-0.5">
              Publishing will make statement <strong className="font-mono">{statement.statementNumber}</strong> immediately visible in the <span className="font-semibold">{statement.companyName}</span> B2B portal.
            </p>
          </div>
        </div>

        {statement.companyContactEmail && (
          <div className="p-3 bg-page/70 border border-border rounded-xl flex items-center gap-2.5 text-xs text-text">
            <Mail className="w-4 h-4 text-primary shrink-0" />
            <span>
              Automated invoice notification will be dispatched to SPOC:{' '}
              <span className="font-bold font-mono">{statement.companyContactEmail}</span>
            </span>
          </div>
        )}

        <div className="bg-page/70 p-3 rounded-xl border border-border text-xs space-y-1.5">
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
            <span className="text-text-muted">Creator Sign-Off:</span>
            <span className="text-text">{statement.creatorAdminEmail || 'Verified'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Second Verifier:</span>
            <span className="text-text">{statement.verifierAdminEmail || 'Verified'}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Publication Memo (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g. October monthly billing statement approved for client settlement"
            className="w-full bg-page border border-border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={publishMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            disabled={publishMutation.isPending}
          >
            {publishMutation.isPending ? 'Publishing...' : 'Publish Statement'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
