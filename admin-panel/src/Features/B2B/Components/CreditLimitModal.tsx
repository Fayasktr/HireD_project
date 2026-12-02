import React, { useState, useEffect } from 'react'
import {
  CreditCard,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  CheckCircle,
} from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Alert } from '@/Components/Ui/Alert'
import { STAFF_ROLES } from '@/Lib/Constants'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import {
  useCompanyCreditStatus,
  useUpdateCompanyCreditLimit,
} from '@/Features/B2B/Hooks/UseCompanyQueries'
import { toast } from '@/Store/UseToastStore'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { formatCurrency } from '@/Features/Reports/Utils/Formatters'
import { MAX_CREDIT_LIMIT } from '@/Features/B2B/Schemas/CompanySchemas'
import type { ApprovalRecord } from '@/Features/Approvals/Types'
import type { Company } from '@/Features/B2B/Types'

export interface CreditLimitModalProps {
  isOpen: boolean
  onClose: () => void
  company: Company | null
  pendingApproval?: ApprovalRecord | null
}

export const CreditLimitModal: React.FC<CreditLimitModalProps> = ({
  isOpen,
  onClose,
  company,
  pendingApproval,
}) => {
  const companyId = company?.id || null
  const { role, isSuperAdmin } = usePermission()
  const isDirectAdmin = isSuperAdmin || role === STAFF_ROLES.ADMIN

  const {
    data: creditStatus,
    isLoading,
    isError,
    error,
    refetch,
  } = useCompanyCreditStatus(companyId, { enabled: isOpen && Boolean(companyId) })

  const updateMutation = useUpdateCompanyCreditLimit(companyId || '')
  const isSubmitting = updateMutation.isPending

  const [newLimit, setNewLimit] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (creditStatus) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNewLimit(String(creditStatus.creditLimit ?? 0))
    } else if (isOpen) {
      setNewLimit('')
    }
    setErrorMessage(null)
  }, [creditStatus, isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const parsed = parseFloat(newLimit)
    if (!Number.isFinite(parsed) || parsed < 0) {
      setErrorMessage('Please enter a valid credit limit of ₹0 or greater.')
      return
    }
    if (parsed > MAX_CREDIT_LIMIT) {
      setErrorMessage('Credit limit cannot exceed ₹1,00,00,00,000.')
      return
    }

    try {
      const res = await updateMutation.mutateAsync(parsed)
      if (res.isPendingApproval) {
        toast.info(
          res.message || 'Credit limit adjustment submitted for administrative approval.',
          'Dual-Control Sign-Off'
        )
      } else {
        toast.success(res.message || 'Company credit limit updated successfully.')
      }
      onClose()
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Failed to update company credit limit.'))
    }
  }

  if (!company) return null

  const currentLimit = creditStatus?.creditLimit ?? 0
  const usedCredit = creditStatus?.usedCredit ?? 0
  const reservedCredit = creditStatus?.reservedCredit ?? 0
  const availableCredit = creditStatus?.availableCredit ?? 0
  const isExceeded = creditStatus?.isCreditExceeded ?? availableCredit < 0

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Revolving Credit Limit — ${company.name || company.companyName}`}
      description="Manage revolving credit allocation and exposure protection for this corporate account."
      className="max-w-lg"
    >
      {isLoading ? (
        <div className="py-10 text-center space-y-2">
          <div className="inline-block animate-spin w-8 h-8 border-3 border-primary border-t-transparent rounded-full" />
          <p className="text-xs text-text-muted">Fetching credit balance and exposure data...</p>
        </div>
      ) : isError ? (
        <div className="space-y-4 py-4">
          <Alert variant="error" title="Unable to load credit status">
            {getApiErrorMessage(error, 'Failed to fetch credit records from backend.')}
          </Alert>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Dual-Control Governance Notice */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              isDirectAdmin
                ? 'bg-purple-50/60 border-purple-200/80 text-purple-900'
                : 'bg-amber-50/70 border-amber-200/80 text-amber-900'
            }`}
          >
            {isDirectAdmin ? (
              <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-semibold block">
                {isDirectAdmin ? 'Direct Operational Authority' : 'Maker-Checker Approval Required'}
              </span>
              <p className="mt-0.5 leading-relaxed text-[11px] opacity-90">
                {isDirectAdmin
                  ? 'Administrator adjustments apply immediately to this account.'
                  : 'Accounts / HR updates create a dual-control request requiring sign-off from an Administrator.'}
              </p>
            </div>
          </div>

          {pendingApproval && (
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 text-xs flex items-start gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Waiting for Confirmation</span>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  A credit limit change is already pending Admin approval.
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <Alert variant="error" title="Action Failed">
              {errorMessage}
            </Alert>
          )}

          {/* Current Exposure Card */}
          <div className="p-4 rounded-xl border border-border bg-page/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-primary" />
                Current Revolving Position
              </span>
              {isExceeded && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                  <AlertTriangle className="w-3 h-3 text-rose-600" />
                  Credit Exceeded
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-surface border border-border">
                <span className="text-[10px] text-text-muted block">Approved Limit</span>
                <span className="font-extrabold text-sm text-text font-mono">
                  {formatCurrency(currentLimit)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface border border-border">
                <span className="text-[10px] text-text-muted block">Available Credit</span>
                <span
                  className={`font-extrabold text-sm font-mono ${
                    availableCredit < 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(availableCredit)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface border border-border">
                <span className="text-[10px] text-text-muted block flex items-center gap-1">
                  <CheckCircle className="w-2.5 h-2.5 text-slate-400" /> Billed Unpaid
                </span>
                <span className="font-semibold text-text font-mono">
                  {formatCurrency(usedCredit)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface border border-border">
                <span className="text-[10px] text-text-muted block flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5 text-slate-400" /> In-Flight Reserved
                </span>
                <span className="font-semibold text-text font-mono">
                  {formatCurrency(reservedCredit)}
                </span>
              </div>
            </div>
          </div>

          {/* New Limit Input */}
          <div>
            <label htmlFor="new-credit-limit" className="block text-xs font-semibold text-text mb-1">
              New Revolving Credit Limit (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-sm font-bold">
                ₹
              </span>
              <Input
                id="new-credit-limit"
                type="number"
                min="0"
                max={MAX_CREDIT_LIMIT}
                step="1000"
                value={newLimit}
                onChange={(e) => {
                  setNewLimit(e.target.value)
                  setErrorMessage(null)
                }}
                placeholder="e.g., 100000"
                className="pl-7 font-mono font-bold text-sm"
                required
              />
            </div>
            <p className="text-[11px] text-text-muted mt-1.5 flex items-start gap-1">
              <Info className="w-3 h-3 text-primary shrink-0 mt-0.5" />
              <span>
                Enter 0 for prepayment-only accounts. Orders exceeding available credit will trigger an operational hold.
              </span>
            </p>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-[130px]">
              {isSubmitting ? 'Updating...' : isDirectAdmin ? 'Update Limit' : 'Submit for Approval'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
