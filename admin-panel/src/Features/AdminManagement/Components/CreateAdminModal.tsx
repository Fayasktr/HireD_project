import { useState, type FormEvent } from 'react'
import { Modal, Button, Input, PhoneInput, Alert, Select, type SelectOption } from '@/Components/Ui'
import { useCreateAdmin } from '@/Features/AdminManagement/Hooks/UseAdmins'
import { toast } from '@/Store/UseToastStore'
import type { ApiError } from '@/Lib/Http/Errors'
import { ALL_ROLES, ROLE_PROFILES_METADATA, type AdminRole } from '@/Features/Auth/Utils/Permissions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'

const ROLE_OPTIONS: SelectOption<AdminRole>[] = ALL_ROLES
  .filter((r) => r !== 'SUPER_ADMIN')
  .map((r) => ({
    value: r,
    label: ROLE_PROFILES_METADATA[r]?.label || r,
  }))

export interface CreateAdminModalProps {
  isOpen: boolean
  onClose: () => void
}

export function CreateAdminModal({ isOpen, onClose }: CreateAdminModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('+91')
  const [role, setRole] = useState<AdminRole>('ADMIN')
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([])
  const [canViewPrices, setCanViewPrices] = useState(false)

  const [nameError, setNameError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<string | null>(null)

  const createAdminMutation = useCreateAdmin()
  const { data: regionsData, isLoading: isRegionsLoading } = useRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

  function resetForm() {
    setFullName('')
    setEmail('')
    setPhone('')
    setRole('ADMIN')
    setSelectedRegionIds([])
    setCanViewPrices(false)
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

    if (!trimmedPhone) {
      setPhoneError('Phone number is required')
      hasError = true
    } else if (!/^[+0-9\s\-()]{7,20}$/.test(trimmedPhone)) {
      setPhoneError('Please enter a valid phone number')
      hasError = true
    }

    if (role === 'LEAD_HEAD' && !selectedRegionIds.length) {
      setGeneralError('Assign at least one region to Lead/Head.')
      return
    }

    if (hasError) {
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    const finalPhone = trimmedPhone.startsWith('+') ? trimmedPhone : `${countryCode}${trimmedPhone}`

    createAdminMutation.mutate(
      {
        fullName: trimmedName,
        email: trimmedEmail,
        phone: finalPhone,
        role: role !== 'ADMIN' ? role : undefined,
        regionIds: selectedRegionIds.length > 0 ? selectedRegionIds : undefined,
        canViewPrices: (role === 'OPERATIONS_EXECUTIVE' || role === 'OPS_EXECUTIVE') ? canViewPrices : undefined,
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

          const msg = apiErr.message || 'Failed to create staff member.'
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
      title="Create Staff Member"
      description="Invite a new user to the HireD Ops portal and assign their role profile and regions."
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
            label="Phone Number"
            required
            placeholder="e.g. 98765 43210"
            countryCode={countryCode}
            onCountryCodeChange={setCountryCode}
            disableCountryValidation
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              if (phoneError) setPhoneError(null)
            }}
            error={phoneError || undefined}
          />

          {/* Role Profile Selection */}
          <Select
            label="Role Profile"
            required
            value={role}
            onChange={(val) => setRole(val as AdminRole)}
            options={ROLE_OPTIONS}
          />

          {/* Price Visibility Option for Operations Executive */}
          {(role === 'OPERATIONS_EXECUTIVE' || role === 'OPS_EXECUTIVE') && (
            <div className="p-3 rounded-xl border border-amber-200/60 bg-amber-50/50">
              <label className="flex items-center gap-2.5 text-xs text-text font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={canViewPrices}
                  onChange={(e) => setCanViewPrices(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary cursor-pointer"
                />
                <span>Allow Trip Price Visibility (Opt-in for Operations Executive)</span>
              </label>
              <p className="text-[11px] text-text-muted mt-1 pl-6">
                By default, trip amounts and fares are masked for Operations Executives. Check this to grant financial visibility.
              </p>
            </div>
          )}

          {/* Assigned Regions Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text">
              Assigned Regions
            </label>
            {isRegionsLoading ? (
              <p className="text-xs text-text-muted p-2">Loading available regions...</p>
            ) : availableRegions.length === 0 ? (
              <div className="p-3 rounded-xl border border-border bg-surface-muted/30 text-xs text-text-muted">
                No active regions found. Please add regions in Regions Management first.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl border border-border bg-surface-muted/30">
                {availableRegions.map((reg) => {
                  const isChecked = selectedRegionIds.includes(reg.id)
                  return (
                    <label
                      key={reg.id}
                      className="flex items-center gap-2 text-xs text-text cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRegionIds((prev) => [...prev, reg.id])
                          } else {
                            setSelectedRegionIds((prev) => prev.filter((id) => id !== reg.id))
                          }
                        }}
                        className="rounded border-border text-primary focus:ring-primary cursor-pointer"
                      />
                      <span>{reg.name}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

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
