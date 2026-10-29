import { useState, useEffect, type FormEvent } from 'react'
import { AlertCircle } from 'lucide-react'
import { Modal, Button, Alert } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import { useGenerateStatement } from '../Hooks/UseStatementQueries'

interface GenerateStatementModalProps {
  isOpen: boolean
  onClose: () => void
  companies?: { id: string; name: string }[]
}

const DEFAULT_COMPANIES = [
  { id: '20550156-5036-45cc-a82e-9230a961ecc3', name: 'BlueDart Express Logistics' },
  { id: '652324af-9fb2-42da-aafc-cfd4a9e40aed', name: 'Apex Freight Logistics Ltd' },
]

export function GenerateStatementModal({
  isOpen,
  onClose,
  companies = DEFAULT_COMPANIES,
}: GenerateStatementModalProps) {
  const currentMonthStr = new Date().toISOString().slice(0, 7) // YYYY-MM
  const [companyId, setCompanyId] = useState(companies[0]?.id || '')
  const [month, setMonth] = useState(currentMonthStr)
  const [notes, setNotes] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ companyId?: string; month?: string }>({})

  useEffect(() => {
    if (companies.length > 0 && (!companyId || !companies.some((c) => c.id === companyId))) {
      setCompanyId(companies[0].id)
    }
  }, [companies, companyId])

  const generateMutation = useGenerateStatement()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    const errors: { companyId?: string; month?: string } = {}

    if (!companyId) {
      errors.companyId = 'Please select a partner company.'
    }

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      errors.month = 'Please select a valid target month (YYYY-MM).'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.warning('Please select a valid partner company and target billing month.')
      return
    }

    setFieldErrors({})

    generateMutation.mutate(
      { companyId, month, notes: notes.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(`Statement draft for ${month} generated successfully`)
          onClose()
        },
        onError: (err: Error) => {
          const msg = err.message || 'Failed to generate statement batch.'
          setErrorMessage(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Generate Monthly Statement Draft">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <Alert variant="danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </Alert>
        )}

        <div className="text-xs text-text-muted">
          Aggregates all closed, unbilled operational trips completed within the target month. Invariant rules guarantee zero double-billing.
        </div>

        {/* Partner Company Selector */}
        <div>
          <label htmlFor="partner-company-select" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Partner Company <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <select
              id="partner-company-select"
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value)
                if (fieldErrors.companyId) setFieldErrors((prev) => ({ ...prev, companyId: undefined }))
              }}
              className={`w-full bg-page border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer ${
                fieldErrors.companyId ? 'border-danger' : 'border-border'
              }`}
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Target Billing Month */}
        <div>
          <label htmlFor="billing-month-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Billing Month <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              id="billing-month-input"
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value)
                if (fieldErrors.month) setFieldErrors((prev) => ({ ...prev, month: undefined }))
              }}
              max={currentMonthStr}
              className={`w-full bg-page border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all ${
                fieldErrors.month ? 'border-danger' : 'border-border'
              }`}
            />
          </div>
          <span className="text-[11px] text-text-muted mt-1 block">
            Exactly one statement is permitted per company and calendar month.
          </span>
        </div>

        {/* Audit Notes */}
        <div>
          <label htmlFor="audit-notes-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
            Internal Audit Notes (Optional)
          </label>
          <textarea
            id="audit-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g. October corporate billing cycle verification batch"
            className="w-full bg-page border border-border rounded-xl p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={generateMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-primary hover:bg-primary-hover text-white cursor-pointer"
            disabled={generateMutation.isPending}
          >
            {generateMutation.isPending ? 'Generating Draft...' : 'Generate Statement'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
