import { useState, useMemo, type FormEvent } from 'react'
import { Modal, Button, Input, PhoneInput, Alert, Select, type SelectOption } from '@/Components/Ui'
import { useUpdateAdmin } from '@/Features/AdminManagement/Hooks/UseAdmins'
import { toast } from '@/Store/UseToastStore'
import type { AdminUser } from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'
import { ALL_ROLES, ROLE_PROFILES_METADATA, type AdminRole } from '@/Features/Auth/Utils/Permissions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'

const EDIT_ROLE_OPTIONS: SelectOption<AdminRole>[] = ALL_ROLES.filter((r) => r !== 'SUPER_ADMIN').map((r) => ({
  value: r,
  label: ROLE_PROFILES_METADATA[r]?.label || r,
}))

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
  const [role, setRole] = useState<AdminRole>((admin.role as AdminRole) || 'ADMIN')
  const { data: regionsData, isLoading: isRegionsLoading } = useRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = useMemo(() => regionsData?.items || [], [regionsData?.items])

  const [userModifiedRegionIds, setUserModifiedRegionIds] = useState<string[] | null>(null)

  const selectedRegionIds = useMemo(() => {
    if (userModifiedRegionIds !== null) {
      return userModifiedRegionIds
    }
    const directIds = admin.regionIds || []
    if (directIds.length > 0) return directIds
    if (admin.regions && admin.regions.length > 0 && availableRegions.length > 0) {
      const regionNames = admin.regions.map((r) => (typeof r === 'string' ? r : r.name))
      const matchedIds = availableRegions
        .filter((r) => regionNames.includes(r.name) || directIds.includes(r.id))
        .map((r) => r.id)
      if (matchedIds.length > 0) return matchedIds
    }
    return admin.regions?.map((r) => (typeof r === 'string' ? r : r.id)).filter((id): id is string => Boolean(id)) || []
  }, [userModifiedRegionIds, admin.regionIds, admin.regions, availableRegions])

  const [canViewPrices, setCanViewPrices] = useState<boolean>(Boolean(admin.canViewPrices))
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

    if (role === 'LEAD_HEAD' && !selectedRegionIds.length) {
      setGeneralError('Assign at least one region to Lead/Head.')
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
          role,
          regionIds: selectedRegionIds,
          canViewPrices: (role === 'OPERATIONS_EXECUTIVE' || role === 'OPS_EXECUTIVE') ? canViewPrices : undefined,
        },
      },
      {
        onSuccess: () => {
          toast.edit(`Staff member ${trimmedName} updated successfully`)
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
          const msg = apiErr.message || 'Failed to update staff member.'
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
        onCountryCodeChange={setCountryCode}
        disableCountryValidation
        placeholder="e.g. 98765 43210"
        onChange={(e) => {
          setPhone(e.target.value)
          if (phoneError) setPhoneError(null)
        }}
        error={phoneError || undefined}
      />

      {/* Role Profile Selection */}
      {admin.isSuperAdmin ? (
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-text">
            Role Profile
          </label>
          <div className="px-3 py-2 rounded-xl border border-purple-200 bg-purple-50 text-purple-900 text-xs font-semibold">
            Super Admin (Role cannot be demoted)
          </div>
        </div>
      ) : (
        <Select
          label="Role Profile"
          value={role}
          onChange={(val) => setRole(val as AdminRole)}
          options={EDIT_ROLE_OPTIONS}
        />
      )}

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
                        setUserModifiedRegionIds([...selectedRegionIds, reg.id])
                      } else {
                        setUserModifiedRegionIds(selectedRegionIds.filter((id) => id !== reg.id))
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
      title="Edit Staff Member"
      description="Update staff profile details, role profile, and assigned regions."
      bodyClassName="overflow-visible"
    >
      <EditAdminForm key={admin.id} admin={admin} onClose={onClose} />
    </Modal>
  )
}
