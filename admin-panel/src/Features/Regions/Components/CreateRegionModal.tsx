import { useState, type FormEvent } from 'react'
import { Modal, Button, Input, Alert } from '@/Components/Ui'
import { useCreateRegionMutation } from '../Hooks/UseRegionQueries'
import { toast } from '@/Store/UseToastStore'
import { API_ERROR_CODES } from '@/Lib/Constants'
import type { ApiError } from '@/Lib/Http/Errors'

export interface CreateRegionModalProps {
  isOpen: boolean
  onClose: () => void
}

export function CreateRegionModal({ isOpen, onClose }: CreateRegionModalProps) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [nameError, setNameError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)

  const createMutation = useCreateRegionMutation()

  function resetForm() {
    setName('')
    setCode('')
    setIsActive(true)
    setNameError(null)
    setCodeError(null)
    setGeneralError(null)
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (createMutation.isPending) return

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

    const finalCode =
      trimmedCode ||
      trimmedName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32)

    createMutation.mutate(
      {
        name: trimmedName,
        code: finalCode,
        isActive,
      },
      {
        onSuccess: (data) => {
          toast.success(`Region "${data.name}" (${data.code}) created successfully.`)
          handleClose()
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
          const msg = apiErr.message || 'Failed to create region.'
          setGeneralError(msg)
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Operating Region"
      description="Add a new geographic region for dispatching, driver allocation, and data scoping."
    >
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
          helperText="Full display name of the operating territory (2–120 characters)."
        />

        <Input
          label="Region Code (Optional)"
          placeholder="e.g. EKM_01 or leave blank to auto-generate"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase())
            if (codeError) setCodeError(null)
          }}
          error={codeError || undefined}
          helperText="Unique uppercase identifier for system filters and hub queries (optional; auto-generated if omitted)."
        />

        <div className="pt-1">
          <label className="flex items-center gap-2.5 text-xs text-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary cursor-pointer w-4 h-4"
            />
            <span className="font-semibold">Active for immediate operational dispatching</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border mt-5">
          <Button variant="secondary" onClick={handleClose} disabled={createMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={createMutation.isPending}>
            Create Region
          </Button>
        </div>
      </form>
    </Modal>
  )
}
