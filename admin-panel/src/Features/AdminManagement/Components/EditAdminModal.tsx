import { useState, type FormEvent } from 'react'
import { Modal, Button, Input, PhoneInput, Alert } from '@/Components/Ui'
import { useUpdateAdmin } from '@/Features/AdminManagement/Hooks/UseAdmins'
import { toast } from '@/Store/UseToastStore'
import type { AdminUser } from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'

export interface EditAdminModalProps {
  isOpen: boolean
  onClose: () => void
  admin: AdminUser | null
}

interface EditAdminFormProps {
  admin: AdminUser
  onClose: () => void
}

function EditAdminForm({ admin, onClose }: EditAdminFormProps) {
  const [fullName, setFullName] = useState(admin.fullName || '')
  const [phone, setPhone] = useState(admin.phone || '')
  const [countryCode, setCountryCode] = useState('+91')
  const [nameError, setNameError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)

  const updateMutation = useUpdateAdmin()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (updateMutation.isPending) return

    setNameError(null)
    setPhoneError(null)
    setGeneralError(null)

    const trimmedName = fullName.trim()
    const trimmedPhone = phone.trim()

    if (!trimmedName) {
      setNameError('Full name is required')
      toast.warning('Full name is required before saving changes.')
      return
    }

    if (trimmedPhone && !/^[+0-9\s\-()]{7,20}$/.test(trimmedPhone)) {
      setPhoneError('Please enter a valid phone number')
      toast.warning('Please enter a valid phone number.')
      return
    }

    const finalPhone = trimmedPhone
      ? (trimmedPhone.startsWith('+') ? trimmedPhone : `${countryCode}${trimmedPhone}`)
      : null

    updateMutation.mutate(
      {
        id: admin.id,
        payload: {
          fullName: trimmedName,
          phone: finalPhone,
        },
      },
      {
        onSuccess: () => {
          toast.edit(`Admin ${trimmedName} updated successfully`)
          onClose()
        },
        onError: (err) => {
          const apiErr = err as ApiError
          let fieldErrorAssigned = false
          if (apiErr.details && Array.isArray(apiErr.details)) {
            for (const d of apiErr.details) {
              const f = d.field?.toLowerCase()
              if (f === 'fullname' || f === 'name') {
                setNameError(d.message)
                fieldErrorAssigned = true
              } else if (f === 'phone') {
                setPhoneError(d.message)
                fieldErrorAssigned = true
              }
            }
          }
          const msg = apiErr.message || 'Failed to update admin.'
          if (!fieldErrorAssigned) {
            setGeneralError(msg)
          }
          toast.error(msg)
        },
      }
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
      {generalError && <Alert variant="error">{generalError}</Alert>}

      {/* Email is read-only */}
      <Input
        label="Email Address"
        value={admin.email}
        disabled
        helperText="Email cannot be changed."
      />

      <Input
        label="Full Name"
        value={fullName}
        onChange={(e) => {
          setFullName(e.target.value)
          if (nameError) setNameError(null)
        }}
        error={nameError || undefined}
      />

      <PhoneInput
        label="Phone Number"
        value={phone}
        countryCode={countryCode}
        countryCodeWidth="w-24"
        onCountryCodeChange={setCountryCode}
        placeholder="e.g. 98765 43210"
        onChange={(e) => {
          setPhone(e.target.value)
          if (phoneError) setPhoneError(null)
        }}
        error={phoneError || undefined}
      />

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-5">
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

export function EditAdminModal({ isOpen, onClose, admin }: EditAdminModalProps) {
  if (!isOpen || !admin) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Admin"
      description="Update administrator profile details."
      bodyClassName="overflow-visible"
    >
      <EditAdminForm key={admin.id} admin={admin} onClose={onClose} />
    </Modal>
  )
}
