import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { useReactivateDriver } from '../Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { UserCheck } from 'lucide-react'
import type { Driver } from '../Types'

interface ReactivateDriverModalProps {
  driver: Driver | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (driver?: Driver) => void
}

interface ReactivateDriverFormProps {
  driver: Driver
  onClose: () => void
  onSuccess?: (driver?: Driver) => void
}

const ReactivateDriverForm: React.FC<ReactivateDriverFormProps> = ({
  driver,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const reactivateMutation = useReactivateDriver()

  const handleConfirm = async () => {
    setErrorMessage(null)
    try {
      const updated = await reactivateMutation.mutateAsync(driver.id)
      toast.success(`Driver ${driver.fullName || driver.driverCode} reactivated successfully`)
      onSuccess?.(updated)
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to reactivate driver.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <Alert variant="error">
          {errorMessage}
        </Alert>
      )}

      <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
        <UserCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-950">
          <span className="font-semibold">Restore Fleet Privileges:</span>
          <p className="text-[11px] text-emerald-800 mt-0.5 leading-snug">
            Reactivating <strong>{driver.fullName || driver.driverCode || 'Driver'}</strong> ({driver.driverCode}) will restore full access to their mobile driver app, enable availability scheduling, and permit active trip dispatching.
          </p>
        </div>
      </div>

      {driver.suspensionReason && (
        <div className="p-3 bg-gray-50 rounded-xl border border-border text-xs space-y-1">
          <span className="text-text-muted font-bold uppercase text-[10px] tracking-wider">Previous Suspension Note:</span>
          <p className="text-text italic">{driver.suspensionReason}</p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        <Button variant="ghost" onClick={onClose} disabled={reactivateMutation.isPending}>
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer font-medium"
          disabled={reactivateMutation.isPending}
        >
          {reactivateMutation.isPending ? 'Reactivating...' : 'Confirm Reactivation'}
        </Button>
      </div>
    </div>
  )
}

export const ReactivateDriverModal: React.FC<ReactivateDriverModalProps> = ({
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
      title="Reactivate Driver Account"
      description={`Restore active duty for ${driver.fullName || driver.driverCode || 'Driver'}`}
      className="max-w-md"
    >
      {isOpen && (
        <ReactivateDriverForm
          key={driver.id}
          driver={driver}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  )
}
