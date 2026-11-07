import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { useSuspendDriver } from '../Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { ShieldAlert } from 'lucide-react'
import type { Driver } from '../Types'

interface SuspendDriverModalProps {
  driver: Driver | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (driver?: Driver) => void
}

interface SuspendDriverFormProps {
  driver: Driver
  onClose: () => void
  onSuccess?: (driver?: Driver) => void
}

const SuspendDriverForm: React.FC<SuspendDriverFormProps> = ({
  driver,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const suspendMutation = useSuspendDriver()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!reason.trim() || reason.trim().length < 10) {
      setReasonError('A mandatory suspension audit reason of at least 10 characters is required.')
      toast.warning('A mandatory suspension audit reason of at least 10 characters is required.')
      return
    }

    setReasonError(null)
    setErrorMessage(null)
    try {
      const updated = await suspendMutation.mutateAsync({
        driverId: driver.id,
        payload: { reason: reason.trim() },
      })
      toast.delete(`Driver ${driver.fullName || driver.driverCode} suspended successfully`)
      onSuccess?.(updated)
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to suspend driver account.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="text-xs text-rose-950">
          <span className="font-semibold">Operational Impact Notice:</span>
          <p className="text-[11px] text-rose-800 mt-0.5 leading-snug">
            Suspending <strong>{driver.fullName || driver.driverCode || 'Driver'}</strong> will instantly revoke mobile app trip allocations and disable active dispatcher assignments.
          </p>
        </div>
      </div>

      <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-text-muted">Driver Identity:</span>
          <span className="font-semibold text-text">{driver.fullName || 'Driver'} ({driver.driverCode})</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Registered Vehicle:</span>
          <span className="font-mono text-text">{driver.vehicleNumber || 'Unassigned'}</span>
        </div>
      </div>

      <div>
        <label htmlFor="suspendReasonInput" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          Mandatory Suspension Audit Reason <span className="text-rose-500">*</span>
        </label>
        <Textarea
          id="suspendReasonInput"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (reasonError) setReasonError(null)
            if (errorMessage) setErrorMessage(null)
          }}
          placeholder="e.g. Safety protocol violation reported by corporate client SPOC pending investigation."
          rows={3}
          error={reasonError || undefined}
          required
          autoFocus
        />
        <p className="text-[11px] text-text-muted mt-1">
          Minimum 10 characters. Recorded in the governance audit trail for regulatory compliance.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button type="button" variant="ghost" onClick={onClose} disabled={suspendMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger"
          className="!bg-[#DC2626] hover:!bg-[#B91C1C] active:!bg-[#991B1B] !text-white cursor-pointer font-medium border-transparent"
          disabled={suspendMutation.isPending || reason.trim().length < 10}
        >
          {suspendMutation.isPending ? 'Suspending...' : 'Suspend Driver'}
        </Button>
      </div>
    </form>
  )
}

export const SuspendDriverModal: React.FC<SuspendDriverModalProps> = ({
  driver,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!driver) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Suspend Driver Account"
      description={`Disciplinary & Compliance Action for ${driver.fullName || driver.driverCode || 'Driver'} (${driver.driverCode})`}
      className="max-w-md"
    >
      {isOpen && (
        <SuspendDriverForm
          key={driver.id}
          driver={driver}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
