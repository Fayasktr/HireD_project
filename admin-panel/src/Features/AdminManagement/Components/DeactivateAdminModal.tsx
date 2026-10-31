import { useState, type FormEvent } from 'react'
import { Modal, Button, Textarea, Alert } from '@/Components/Ui'
import { useUpdateAdminStatus } from '@/Features/AdminManagement/Hooks/UseAdmins'
import { toast } from '@/Store/UseToastStore'
import type { AdminUser } from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'

export interface DeactivateAdminModalProps {
  isOpen: boolean
  onClose: () => void
  admin: AdminUser | null
}

interface DeactivateAdminFormProps {
  admin: AdminUser
  onClose: () => void
}

function DeactivateAdminForm({ admin, onClose }: DeactivateAdminFormProps) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)

  const statusMutation = useUpdateAdminStatus()

  const isConfirmDisabled = !reason.trim() || statusMutation.isPending

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    // Sanitize reason: replace non-alphanumeric chars with spaces, collapse multiple spaces, trim
    const sanitizedReason = reason
      .replace(/[^A-Za-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (!reason.trim() || !sanitizedReason) {
      setReasonError('Please provide a mandatory deactivation reason.')
      toast.warning('Please provide a mandatory deactivation reason.')
      return
    }

    if (sanitizedReason.length < 5 || !/^(?=.*[A-Za-z])[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(sanitizedReason)) {
      const errMsg = 'Deactivation reason must be at least 5 characters and contain letters.'
      setReasonError(errMsg)
      toast.warning(errMsg)
      return
    }

    if (statusMutation.isPending) return

    setReasonError(null)
    setError(null)
    statusMutation.mutate(
      {
        id: admin.id,
        payload: {
          isActive: false,
          deactivationReason: sanitizedReason,
        },
      },
      {
        onSuccess: () => {
          toast.delete(`Admin ${admin.fullName} deactivated successfully`)
          onClose()
        },
        onError: (err) => {
          const apiErr = err as ApiError
          const detailMsg = apiErr.details?.[0]?.message
          const msg = detailMsg || apiErr.message || 'Failed to deactivate admin.'
          setError(msg)
          if (detailMsg) {
            setReasonError(detailMsg)
          }
          toast.error(msg)
        },
      }
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
      <div className="rounded-xl bg-danger-bg p-3.5 border border-danger-border text-xs text-danger-text">
        <p className="font-semibold mb-0.5">Warning</p>
        <p>{admin.fullName} will lose access immediately and be signed out.</p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Textarea
        label="Deactivation Reason (Required)"
        placeholder="Please explain why this administrator account is being deactivated..."
        value={reason}
        onChange={(e) => {
          setReason(e.target.value)
          if (error) setError(null)
          if (reasonError) setReasonError(null)
        }}
        error={reasonError || undefined}
        helperText="Must be at least 5 characters. Letters, numbers, and spaces are supported for compliance audit logs."
      />

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-5">
        <Button variant="secondary" onClick={onClose} disabled={statusMutation.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger"
          disabled={isConfirmDisabled}
          loading={statusMutation.isPending}
        >
          Deactivate Admin
        </Button>
      </div>
    </form>
  )
}

export function DeactivateAdminModal({
  isOpen,
  onClose,
  admin,
}: DeactivateAdminModalProps) {
  if (!isOpen || !admin) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Deactivate Admin"
    >
      <DeactivateAdminForm key={admin.id} admin={admin} onClose={onClose} />
    </Modal>
  )
}
