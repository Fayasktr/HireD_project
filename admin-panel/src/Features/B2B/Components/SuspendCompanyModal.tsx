import React, { useState } from 'react'
import { ShieldAlert, CheckCircle2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useToggleCompanyStatus } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

interface SuspendCompanyModalProps {
  company: Company | null
  targetStatus: CompanyStatus
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const SuspendCompanyModal: React.FC<SuspendCompanyModalProps> = ({
  company,
  targetStatus,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)

  const toggleStatusMutation = useToggleCompanyStatus(company?.id || '')

  if (!company) return null

  const isSuspending = targetStatus === 'SUSPENDED'

  const handleClose = () => {
    setReason('')
    setError(null)
    setApiError(null)
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    if (reason.trim().length < 10) {
      setError('Please provide a mandatory justification of at least 10 characters')
      return
    }

    try {
      await toggleStatusMutation.mutateAsync({
        status: targetStatus,
        reason: reason.trim(),
      })
      handleClose()
      onSuccess?.()
    } catch (err: unknown) {
      setApiError(getApiErrorMessage(err))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isSuspending ? 'Suspend Corporate Partner' : 'Reactivate Corporate Partner'}
      description={`Action on account: ${company.name} (${company.gstin})`}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        {apiError && <Alert variant="error">{apiError}</Alert>}

        {isSuspending ? (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
              <ShieldAlert className="w-5 h-5" />
              <span>Operational Suspension Impact</span>
            </div>
            <ul className="text-xs text-red-700 dark:text-red-300 list-disc list-inside space-y-1">
              <li>Corporate portal users will be blocked from creating new delivery orders.</li>
              <li>Existing in-flight trips will continue unaffected to OTP fulfillment.</li>
              <li>Commercial billing and pending settlements remain accessible to finance admins.</li>
            </ul>
          </div>
        ) : (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Restoration of Service</span>
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Reactivating this account will immediately restore order placement capabilities for all registered company users.
            </p>
          </div>
        )}

        <Textarea
          label={isSuspending ? 'Suspension Reason *' : 'Reactivation Reason *'}
          placeholder={
            isSuspending
              ? 'e.g. Overdue invoice payment past 60-day credit term (Invoice #INV-2026-091)...'
              : 'e.g. Received wire payment settlement confirmation; restored account standing...'
          }
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (error) setError(null)
          }}
          error={error || undefined}
          rows={3}
          required
        />
        <p className="text-[11px] text-text-muted">
          Minimum 10 characters explaining this operational lifecycle action. Logged in audit registry.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isSuspending ? 'danger' : 'primary'}
            isLoading={toggleStatusMutation.isPending}
            disabled={toggleStatusMutation.isPending}
          >
            {isSuspending ? 'Confirm Suspension' : 'Confirm Reactivation'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
