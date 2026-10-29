import React, { useState } from 'react'
import { ShieldAlert, CheckCircle2 } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useToggleCompanyStatus } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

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
      toast.warning('Please provide a mandatory justification of at least 10 characters.')
      return
    }

    try {
      await toggleStatusMutation.mutateAsync({
        status: targetStatus,
        reason: reason.trim(),
      })
      if (isSuspending) {
        toast.delete(`Corporate partner "${company.name}" suspended`)
      } else {
        toast.success(`Corporate partner "${company.name}" reactivated`)
      }
      handleClose()
      onSuccess?.()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to update company account status.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isSuspending ? 'Suspend Corporate Partner' : 'Reactivate Corporate Partner'}
      description={
        isSuspending
          ? `Suspend ${company.name} and freeze new commercial fleet order placement.`
          : `Reactivate ${company.name} and restore platform dispatch permissions.`
      }
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {apiError && (
          <Alert variant="error" className="mb-2">
            {apiError}
          </Alert>
        )}

        {/* Operational Impact Notice */}
        {isSuspending ? (
          <div className="p-5 bg-rose-50/90 border border-rose-200/90 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-800 uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Operational Suspension Impact</span>
            </div>
            <p className="text-xs text-rose-700 leading-relaxed font-normal">
              Existing in-flight trips will continue unaffected to OTP fulfillment. New order creation will be strictly blocked across driver and enterprise channels.
            </p>
          </div>
        ) : (
          <div className="p-5 bg-emerald-50/90 border border-emerald-200/90 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase tracking-wide">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Restoration of Service</span>
            </div>
            <p className="text-xs text-emerald-700 leading-relaxed font-normal">
              Reactivation restores instant access for corporate users to book orders and access billing summaries.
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
        <p className="text-[11px] text-gray-400">
          Minimum 10 characters explaining this operational lifecycle action. Logged in immutable audit registry.
        </p>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isSuspending ? 'danger' : 'primary'}
            isLoading={toggleStatusMutation.isPending}
            className={!isSuspending ? 'bg-[#4F46E5] hover:bg-[#4338CA] text-white' : undefined}
          >
            {isSuspending ? 'Confirm Suspension' : 'Confirm Reactivation'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
