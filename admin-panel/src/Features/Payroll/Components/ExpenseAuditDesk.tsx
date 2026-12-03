import { useState } from 'react'
import { Check, X, ExternalLink, Receipt } from 'lucide-react'
import { Button, Modal, Textarea } from '@/Components/Ui'
import type { PendingExpense, ExpenseType, ExpenseStatus, ReviewExpensePayload } from '../Types'

interface ExpenseAuditDeskProps {
  expenses: PendingExpense[]
  isLoading?: boolean
  onReviewExpense: (id: string, payload: ReviewExpensePayload) => Promise<void>
  isReviewing?: boolean
  canReview?: boolean
}

export function ExpenseAuditDesk({
  expenses,
  isLoading,
  onReviewExpense,
  isReviewing,
  canReview = true,
}: ExpenseAuditDeskProps) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | ExpenseType>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExpenseStatus>('PENDING')
  const [rejectingExpense, setRejectingExpense] = useState<PendingExpense | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null)

  const filteredExpenses = expenses.filter((e) => {
    const matchesType = typeFilter === 'ALL' || e.expenseType === typeFilter
    const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter
    return matchesType && matchesStatus
  })

  const handleApprove = async (expense: PendingExpense) => {
    await onReviewExpense(expense.id, {
      decision: 'APPROVED',
      approvedAmount: expense.amount,
      auditNotes: 'Approved during payroll reimbursement review.',
    })
  }

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingExpense || rejectionReason.trim().length < 5) return

    await onReviewExpense(rejectingExpense.id, {
      decision: 'REJECTED',
      rejectionReason: rejectionReason.trim(),
    })
    setRejectingExpense(null)
    setRejectionReason('')
  }

  return (
    <div className="space-y-4">
      {/* Policy Banner */}
      <div className="bg-surface border border-border rounded-xl p-4 flex items-start gap-3">
        <Receipt className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm">
          <span className="font-semibold text-foreground">US-031 Expense Reimbursement Policy:</span>{' '}
          <span className="text-foreground-muted">
            All driver in-flight expenses (fuel top-ups, tolls, parking) require verified physical or digital receipts.
            Approved amounts are automatically credited to the driver wallet for the upcoming disbursement cycle.
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-border">
        {/* Status Filters */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                statusFilter === st
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-surface-muted text-foreground-muted hover:text-foreground'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Expense Type Filters */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['ALL', 'FUEL', 'TOLL', 'PARKING', 'REPAIR', 'OTHER'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={typeFilter === t}
              onClick={() => setTypeFilter(t)}
              className={`px-2.5 py-1 text-xs rounded-md transition-all ${
                typeFilter === t
                  ? 'bg-primary text-white font-semibold'
                  : 'text-foreground-muted hover:text-foreground font-medium'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted uppercase font-semibold">
              <tr>
                <th className="p-4">Expense ID & Date</th>
                <th className="p-4">Driver & Trip</th>
                <th className="p-4">Expense Type</th>
                <th className="p-4">Amount Claimed</th>
                <th className="p-4">Receipt Proof</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Audit Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-foreground-muted">
                    Loading expense claims...
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-foreground-muted">
                    No expense claims found matching filter criteria.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="p-4">
                      <div className="font-mono font-semibold text-foreground">{expense.id}</div>
                      <div className="text-xs text-foreground-muted">
                        {new Date(expense.submittedAt).toLocaleString('en-IN', { hour12: true })}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-foreground">{expense.driverName}</div>
                      <div className="text-xs text-foreground-muted font-mono">
                        Trip: {expense.tripCode}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-surface-muted border border-border text-foreground">
                        {expense.expenseType}
                      </span>
                      {expense.notes && (
                        <div className="text-xs text-foreground-muted mt-1 max-w-xs truncate" title={expense.notes}>
                          {expense.notes}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="font-mono font-bold text-foreground">
                        ₹{expense.amount.toFixed(2)}
                      </div>
                    </td>
                    <td className="p-4">
                      {expense.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReceiptUrl(expense.receiptUrl)}
                          className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </button>
                      ) : (
                        <span className="text-xs text-foreground-muted italic">No receipt attached</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          expense.status === 'PENDING'
                            ? 'bg-amber-500/10 text-amber-600'
                            : expense.status === 'APPROVED'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-rose-500/10 text-rose-600'
                        }`}
                      >
                        {expense.status}
                      </span>
                      {expense.rejectionReason && (
                        <div className="text-[11px] text-rose-600 mt-1 max-w-xs truncate" title={expense.rejectionReason}>
                          Reason: {expense.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {expense.status === 'PENDING' && canReview ? (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setRejectingExpense(expense)
                              setRejectionReason('')
                            }}
                            className="text-xs py-1 px-2.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                          >
                            <X className="w-3.5 h-3.5 mr-1" />
                            Reject
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            onClick={() => handleApprove(expense)}
                            disabled={isReviewing}
                            className="text-xs py-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <Check className="w-3.5 h-3.5 mr-1" />
                            Approve
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-foreground-muted italic">{expense.status === 'PENDING' ? 'Awaiting review' : 'Reviewed'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reject Justification Modal */}
      <Modal
        isOpen={Boolean(rejectingExpense)}
        onClose={() => setRejectingExpense(null)}
        title="Reject Driver Expense Reimbursement"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div className="text-sm text-foreground-muted">
            You are rejecting expense claim <span className="font-mono font-semibold text-foreground">{rejectingExpense?.id}</span> for{' '}
            <span className="font-semibold text-foreground">₹{rejectingExpense?.amount.toFixed(2)}</span> submitted by{' '}
            <span className="font-semibold text-foreground">{rejectingExpense?.driverName}</span>.
          </div>

          <div>
            <Textarea
              label="Rejection Audit Justification (Min 5 characters)"
              placeholder="e.g. Duplicate claim, illegible receipt, or expense outside contract terms..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              required
              rows={3}
            />
            {rejectionReason.length > 0 && rejectionReason.length < 5 && (
              <p className="text-xs text-rose-500 mt-1">Please enter at least 5 characters.</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={() => setRejectingExpense(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={rejectionReason.trim().length < 5 || isReviewing}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview Modal */}
      <Modal
        isOpen={Boolean(previewReceiptUrl)}
        onClose={() => setPreviewReceiptUrl(null)}
        title="Expense Receipt Proof"
        className="max-w-2xl"
      >
        <div className="space-y-4">
          {previewReceiptUrl && (
            <div className="bg-surface-muted rounded-xl overflow-hidden flex items-center justify-center p-2 border border-border">
              <img
                src={previewReceiptUrl}
                alt="Expense receipt"
                className="max-h-[500px] w-auto object-contain rounded-lg"
              />
            </div>
          )}
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={() => setPreviewReceiptUrl(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
