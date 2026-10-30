import { useState } from 'react'
import { Landmark, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react'
import { Modal, Button, Input } from '@/Components/Ui'
import { useSettleBankPayment } from '../Hooks/UseStatementQueries'
import type { Statement } from '../Types'

interface SettleBankPaymentModalProps {
  isOpen: boolean
  statement: Statement | null
  onClose: () => void
}

interface SettleBankPaymentModalContentProps {
  isOpen: boolean
  statement: Statement
  onClose: () => void
}

function SettleBankPaymentModalContent({
  isOpen,
  statement,
  onClose,
}: SettleBankPaymentModalContentProps) {
  const totalBillAmount =
    Number(statement.totalTripAmount || 0) +
    Number(statement.submittedExpenses ?? statement.totalExpenses ?? 0)
  const [bankName, setBankName] = useState('HDFC Bank')
  const [utrNumber, setUtrNumber] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
  const [amountPaid, setAmountPaid] = useState<number>(totalBillAmount)
  const [notes, setNotes] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const settleMutation = useSettleBankPayment()

  if (!statement) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setValidationError(null)

    const normalizedUtr = utrNumber.trim().toUpperCase()
    if (!normalizedUtr || !/^[A-Z0-9-]{10,30}$/.test(normalizedUtr)) {
      setValidationError('Please enter a valid bank UTR / transaction reference number.')
      return
    }

    if (!amountPaid || amountPaid <= 0) {
      setValidationError('Please enter a valid settlement amount greater than 0.')
      return
    }

    if (Number(amountPaid) !== totalBillAmount && Number(amountPaid) !== statement.totalTripAmount) {
      setValidationError(
        `Settlement amount (₹${Number(amountPaid).toLocaleString('en-IN')}) must match statement total amount (₹${totalBillAmount.toLocaleString('en-IN')}).`
      )
      return
    }

    try {
      // Backend expects ISO 8601 date string
      const isoPaymentDate = new Date(paymentDate).toISOString()

      await settleMutation.mutateAsync({
        id: statement.id,
        payload: {
          utrNumber: normalizedUtr,
          paymentDate: isoPaymentDate,
          bankName,
          amountPaid: Number(amountPaid),
          notes: notes.trim() || undefined,
        },
      })
      onClose()
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to record settlement.'
      setValidationError(errorMsg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Bank Payment & Settlement"
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Statement Summary Banner */}
        <div className="bg-[#FAF5FF] border border-[#E9D5FF] rounded-xl p-3.5 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#F3E8FF] border border-[#D8B4FE] flex items-center justify-center shrink-0 mt-0.5">
            <Landmark className="w-4 h-4 text-[#7E22CE]" />
          </div>
          <div className="text-xs">
            <span className="font-semibold text-slate-900 block">
              {statement.companyName}
            </span>
            <span className="text-slate-500 font-mono text-[11px]">
              Statement {statement.statementNumber} • Period: {statement.month}
            </span>
            <div className="mt-1 flex items-center gap-2 font-medium text-slate-700">
              <span>Settlement Amount: ₹{totalBillAmount.toLocaleString('en-IN')}</span>
              <span>•</span>
              <span className="text-[#7E22CE] font-bold">
                {statement.tripsCount} Closed Trips
              </span>
            </div>
          </div>
        </div>

        {/* Two-Person Invariant Notice */}
        <div className="flex items-center gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Both required admin verifications are verified. Releasing external bank payout.
          </span>
        </div>

        {validationError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Bank Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Bank Name <span className="text-rose-500">*</span>
          </label>
          <select
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794]"
          >
            <option value="HDFC Bank">HDFC Bank</option>
            <option value="ICICI Bank">ICICI Bank</option>
            <option value="State Bank of India">State Bank of India</option>
            <option value="Axis Bank">Axis Bank</option>
            <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
            <option value="Yes Bank">Yes Bank</option>
          </select>
        </div>

        {/* UTR Number */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Bank UTR / Transaction Reference Number <span className="text-rose-500">*</span>
          </label>
          <Input
            type="text"
            placeholder="e.g. TXN982347 / UTR1234567890"
            value={utrNumber}
            onChange={(e) => setUtrNumber(e.target.value)}
            required
            className="font-mono"
          />
        </div>

        {/* Grid: Amount & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount Paid (₹) <span className="text-rose-500">*</span>
            </label>
            <Input
              type="number"
              min="1"
              step="1"
              value={amountPaid || ''}
              onChange={(e) => setAmountPaid(Number(e.target.value))}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Date <span className="text-rose-500">*</span>
            </label>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Settlement Remarks (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. NEFT transfer verified with corporate treasury desk"
            rows={2}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794] transition-all"
          />
        </div>

        {/* Dialog Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={settleMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={settleMutation.isPending}
            className="bg-[#6F2794] hover:bg-[#5C1E7D] text-white cursor-pointer flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{settleMutation.isPending ? 'Recording...' : 'Record Settlement'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function SettleBankPaymentModal({
  isOpen,
  statement,
  onClose,
}: SettleBankPaymentModalProps) {
  if (!isOpen || !statement) return null
  return (
    <SettleBankPaymentModalContent
      key={statement.id}
      isOpen={isOpen}
      statement={statement}
      onClose={onClose}
    />
  )
}


