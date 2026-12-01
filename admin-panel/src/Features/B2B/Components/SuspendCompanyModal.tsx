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
          ? `Block new orders for ${company.name}.`
          : `Restore order access for ${company.name}.`
      }
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && (
          <Alert variant="error" className="mb-2">
            {apiError}
          </Alert>
        )}

        {/* Operational Impact Notice */}
        {isSuspending ? (
          <div className="p-4 bg-danger-bg border border-danger-border rounded-xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-danger-text">
              <ShieldAlert className="w-4 h-4 text-danger shrink-0" />
              <span>Operational Suspension Impact</span>
            </div>
            <p className="text-xs text-danger-text/90 leading-relaxed">
              Existing in-flight trips will continue unaffected to OTP fulfillment. New orders will be blocked.
            </p>
          </div>
        ) : (
          <div className="p-4 bg-success-bg border border-success-border rounded-xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-success-text">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Restoration of Service</span>
            </div>
            <p className="text-xs text-success-text/90 leading-relaxed">
              Restores access for {company.name} to place new orders.
            </p>
          </div>
        )}

        <Textarea
          label={isSuspending ? 'Suspension Reason *' : 'Reactivation Reason *'}
          placeholder="Enter reason (minimum 10 characters)..."
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (error) setError(null)
          }}
          error={error || undefined}
          rows={3}
          required
        />

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isSuspending ? 'danger' : 'primary'}
            isLoading={toggleStatusMutation.isPending}
            className={
              isSuspending
                ? '!bg-[#B91C1C] hover:!bg-[#991B1B] text-white font-semibold shadow-xs'
                : undefined
            }
          >
            {isSuspending ? 'Confirm Suspension' : 'Confirm Reactivation'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
