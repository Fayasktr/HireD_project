import React, { useState } from 'react'
import { History, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useCompanyCreditHistory } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { formatCurrency } from '@/Features/Reports/Utils/Formatters'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company, CreditLedgerEventType } from '@/Features/B2B/Types'

export interface CreditHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  company: Company | null
}

const EVENT_TYPES: Array<{ value: CreditLedgerEventType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Events' },
  { value: 'INITIAL_LIMIT', label: 'Initial Limit' },
  { value: 'LIMIT_UPDATED', label: 'Limit Updated' },
  { value: 'ORDER_RESERVED', label: 'Order Reserved' },
  { value: 'RESERVATION_RELEASED', label: 'Reservation Released' },
  { value: 'TRIP_BILLED', label: 'Trip Billed' },
  { value: 'PAYMENT_RECEIVED', label: 'Payment Received' },
  { value: 'PARTIAL_PAYMENT', label: 'Partial Payment' },
  { value: 'CREDIT_NOTE', label: 'Credit Note' },
  { value: 'REFUND', label: 'Refund' },
]

function formatIstDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return iso
  }
}

export const CreditHistoryModal: React.FC<CreditHistoryModalProps> = ({
  isOpen,
  onClose,
  company,
}) => {
  const [page, setPage] = useState(1)
  const [typeFilter, setTypeFilter] = useState<CreditLedgerEventType | 'ALL'>('ALL')

  const companyId = isOpen && company ? company.id : null
  const { data, isLoading, isError, error } = useCompanyCreditHistory(
    companyId,
    { page, limit: 10, type: typeFilter },
    { enabled: Boolean(companyId) }
  )

  if (!company) return null

  const items = data?.items || []
  const pagination = data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Credit Audit Ledger — ${company.name || company.companyName}`}
      description="Immutable revolving credit history ordered newest first."
      className="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <History className="w-4 h-4 text-[#6F2794]" />
            <span>{pagination.total} ledger entries</span>
          </div>

          <select
            aria-label="Filter ledger by event type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as CreditLedgerEventType | 'ALL')
              setPage(1)
            }}
            className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 bg-white text-gray-800"
          >
            {EVENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center text-xs text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#6F2794] mb-2" />
            <span>Loading credit ledger...</span>
          </div>
        ) : isError ? (
          <Alert variant="error">
            {getApiErrorMessage(error, 'Failed to load credit audit history.')}
          </Alert>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            No credit ledger entries found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Timestamp (IST)</th>
                  <th className="py-2.5 px-3">Event</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Used (Prev → New)</th>
                  <th className="py-2.5 px-3">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                      {formatIstDateTime(entry.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F3E8FA] text-[#6F2794] border border-[#E9D5FF]">
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(entry.amount)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {formatCurrency(entry.previousUsed)} → {formatCurrency(entry.newUsed)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-xs">
                      {entry.referenceId && (
                        <span className="font-mono text-[10px] font-semibold text-slate-800 mr-1.5">
                          [{entry.referenceId}]
                        </span>
                      )}
                      <span>{entry.reason || '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
