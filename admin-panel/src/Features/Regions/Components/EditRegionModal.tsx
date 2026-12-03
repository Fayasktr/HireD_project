import { useState, type FormEvent } from 'react'
import { Modal, Button, Input, Alert } from '@/Components/Ui'
import { useUpdateRegionMutation } from '../Hooks/UseRegionQueries'
import { toast } from '@/Store/UseToastStore'
import type { Region } from '../Types'
import { API_ERROR_CODES } from '@/Lib/Constants'
import type { ApiError } from '@/Lib/Http/Errors'

export interface EditRegionModalProps {
  isOpen: boolean
  onClose: () => void
  region: Region | null
}

interface EditRegionFormProps {
  region: Region
  onClose: () => void
}

function EditRegionForm({ region, onClose }: EditRegionFormProps) {
  const [name, setName] = useState(region.name)
  const [code, setCode] = useState(region.code)
  const [isActive, setIsActive] = useState(region.isActive)

  const [nameError, setNameError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)

  const updateMutation = useUpdateRegionMutation()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (updateMutation.isPending) return

    setNameError(null)
    setCodeError(null)
    setGeneralError(null)

    const trimmedName = name.trim()
    const trimmedCode = code.trim().toUpperCase()

    let hasError = false
    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 120) {
      setNameError('Region name must be between 2 and 120 characters')
      hasError = true
    }

    if (trimmedCode) {
      if (trimmedCode.length < 2 || trimmedCode.length > 32) {
        setCodeError('Region code must be between 2 and 32 characters')
        hasError = true
      } else if (!/^[A-Z0-9_-]+$/.test(trimmedCode)) {
        setCodeError('Code can only contain uppercase letters, numbers, underscores, and dashes')
        hasError = true
      }
    }

    if (hasError) return

    updateMutation.mutate(
      {
        id: region.id,
        payload: {
          name: trimmedName,
          ...(trimmedCode ? { code: trimmedCode } : {}),
          isActive,
        },
      },
      {
        onSuccess: (data) => {
          toast.success(`Region "${data.name}" updated successfully.`)
          onClose()
        },
        onError: (err) => {
          const apiErr = err as ApiError
          if (apiErr.code === API_ERROR_CODES.DUPLICATE_ENTITY) {
            const msg = apiErr.message || 'Region with this name or code already exists.'
            if (msg.toLowerCase().includes('code')) {
              setCodeError(msg)
            } else {
              setNameError(msg)
            }
            return
          }
          const msg = apiErr.message || 'Failed to update region.'
          setGeneralError(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
      {generalError && <Alert variant="error">{generalError}</Alert>}

      <Input
        label="Region Name"
        placeholder="e.g. Ernakulam or Delhi NCR"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          if (nameError) setNameError(null)
        }}
        error={nameError || undefined}
      />

      <Input
        label="Region Code (Optional)"
        placeholder="e.g. EKM_01 or leave unchanged"
        value={code}
        onChange={(e) => {
          setCode(e.target.value.toUpperCase())
          if (codeError) setCodeError(null)
        }}
        error={codeError || undefined}
        helperText="Unique uppercase identifier for system filters (optional)."
      />

      <div className="pt-1">
        <label className="flex items-center gap-2.5 text-xs text-text cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-border text-primary focus:ring-primary cursor-pointer w-4 h-4"
          />
          <span className="font-semibold">Active for operational dispatching</span>
        </label>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border mt-5">
        <Button variant="secondary" onClick={onClose} disabled={updateMutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={updateMutation.isPending}>
          Save Changes
        </Button>
      </div>
    </form>
  )
}

export function EditRegionModal({ isOpen, onClose, region }: EditRegionModalProps) {
  if (!isOpen || !region) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Operating Region"
      description={`Update settings for region ${region.code}.`}
    >
      <EditRegionForm key={region.id} region={region} onClose={onClose} />
    </Modal>
  )
}
