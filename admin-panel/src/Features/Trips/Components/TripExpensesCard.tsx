import React, { useState } from 'react'
import { ImageIcon, Receipt } from 'lucide-react'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import type { TripExpenseItem } from '../Types'
import { TripPhotoLightbox } from './TripPhotoLightbox'

interface TripExpensesCardProps {
  expenses?: TripExpenseItem[]
}

const EXPENSE_STATUS_STYLES: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-200',
}

export const TripExpensesCard: React.FC<TripExpensesCardProps> = ({ expenses = [] }) => {
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string; fallbackKey?: string } | null>(null)

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Receipt className="w-4 h-4 text-primary" />
          Driver Trip Expenses &amp; Receipts ({expenses.length})
        </h2>
      </div>

      {expenses.length === 0 ? (
        <p className="text-xs text-text-muted bg-page p-3 rounded-xl border border-border">
          No out-of-pocket expenses submitted for this trip.
        </p>
      ) : (
        <div className="space-y-2.5">
          {expenses.map((expense) => {
            const receiptUrl = expense.receiptViewUrl || expense.receiptPath
            return (
              <div
                key={expense.id}
                className="p-3 bg-page rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-text uppercase">{expense.type}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                        EXPENSE_STATUS_STYLES[expense.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                      }`}
                    >
                      {expense.status}
                    </span>
                    <span className="font-mono font-bold text-text">
                      <MaskedAmount amount={expense.amount} />
                    </span>
                    {expense.approvedAmount != null && (
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        (Approved: <MaskedAmount amount={expense.approvedAmount} />)
                      </span>
                    )}
                  </div>
                  {expense.description && <p className="text-text-muted">{expense.description}</p>}
                  {expense.rejectionReason && (
                    <p className="text-rose-700 text-[11px]">Rejection: {expense.rejectionReason}</p>
                  )}
                </div>

                {receiptUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        title: `${expense.type} Expense Receipt`,
                        url: receiptUrl,
                        fallbackKey: expense.receiptPath || undefined,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:border-primary text-primary text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>View Receipt</span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      <TripPhotoLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  )
}
