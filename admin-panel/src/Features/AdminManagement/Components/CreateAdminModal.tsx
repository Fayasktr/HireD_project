import { useState, type FormEvent } from 'react'
import { Modal, Button, Input, PhoneInput, Alert } from '@/Components/Ui'
import { useCreateAdmin } from '@/Features/AdminManagement/Hooks/UseAdmins'
import { toast } from '@/Store/UseToastStore'
import type { ApiError } from '@/Lib/Http/Errors'

export interface CreateAdminModalProps {
  isOpen: boolean
  onClose: () => void
}

export function CreateAdminModal({ isOpen, onClose }: CreateAdminModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('+91')

  const [nameError, setNameError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<string | null>(null)

  const createAdminMutation = useCreateAdmin()

  function resetForm() {
    setFullName('')
    setEmail('')
    setPhone('')
    setNameError(null)
    setEmailError(null)
    setPhoneError(null)
    setGeneralError(null)
    setSuccessInfo(null)
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (createAdminMutation.isPending) return

    setNameError(null)
    setEmailError(null)
    setPhoneError(null)
    setGeneralError(null)

    let hasError = false
    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim().toLowerCase()
    const trimmedPhone = phone.trim()

    if (!trimmedName) {
      setNameError('Full name is required')
      hasError = true
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!trimmedEmail) {
      setEmailError('Email is required')
      hasError = true
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address')
      hasError = true
    }

    if (trimmedPhone && !/^[+0-9\s\-()]{7,20}$/.test(trimmedPhone)) {
      setPhoneError('Please enter a valid phone number')
      hasError = true
    }

    if (hasError) {
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    const finalPhone = trimmedPhone
      ? (trimmedPhone.startsWith('+') ? trimmedPhone : `${countryCode}${trimmedPhone}`)
      : undefined

    createAdminMutation.mutate(
      {
        fullName: trimmedName,
        email: trimmedEmail,
        phone: finalPhone,
      },
      {
        onSuccess: (data) => {
          toast.success(`Invitation sent to ${data.admin.email}`)
          setSuccessInfo(
            `Invitation sent to ${data.admin.email}. A temporary password has been emailed to them.`
          )
        },
        onError: (err) => {
          const apiErr = err as ApiError
          if (apiErr.code === 'EMAIL_ALREADY_EXISTS') {
            setEmailError('An admin with this email already exists.')
            return
          }

          let fieldErrorAssigned = false
          if (apiErr.details && Array.isArray(apiErr.details)) {
            for (const d of apiErr.details) {
              const f = d.field?.toLowerCase()
              if (f === 'email') {
                setEmailError(d.message)
                fieldErrorAssigned = true
              } else if (f === 'fullname' || f === 'name') {
                setNameError(d.message)
                fieldErrorAssigned = true
              } else if (f === 'phone') {
                setPhoneError(d.message)
                fieldErrorAssigned = true
              }
            }
          }

          const msg = apiErr.message || 'Failed to create admin.'
          if (!fieldErrorAssigned) {
            setGeneralError(msg)
          }
          toast.error(msg)
        },
      }
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Admin"
      description="Invite a new administrator to the HireD Ops portal."
      bodyClassName="overflow-visible"
    >
      {successInfo ? (
        <div className="space-y-5 py-2">
          <Alert variant="success">{successInfo}</Alert>
          <div className="flex justify-end">
            <Button variant="primary" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
          {generalError && <Alert variant="error">{generalError}</Alert>}

          <Input
            label="Full Name"
            placeholder="e.g. Alex Morgan"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value)
              if (nameError) setNameError(null)
            }}
            error={nameError || undefined}
          />

          <Input
            label="Email Address"
            type="email"
            placeholder="e.g. alex@hired.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (emailError) setEmailError(null)
            }}
            error={emailError || undefined}
          />

          <PhoneInput
            label="Phone Number (Optional)"
            placeholder="e.g. 98765 43210"
            countryCode={countryCode}
            countryCodeWidth="w-24"
            onCountryCodeChange={setCountryCode}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              if (phoneError) setPhoneError(null)
            }}
            error={phoneError || undefined}
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-5">
            <Button variant="secondary" onClick={handleClose} disabled={createAdminMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createAdminMutation.isPending}>
              Send Invitation
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
