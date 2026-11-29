import React, { useState } from 'react'
import { Plus, Edit2, CheckCircle2, XCircle, ShieldAlert, Package } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useB2CPackages, useCreateB2CPackage, useUpdateB2CPackage } from '../Hooks/UseB2CQueries'
import { toast } from '@/Store/UseToastStore'
import type { B2CPackage } from '../Types'

interface B2CPackagesModalProps {
  isOpen: boolean
  onClose: () => void
}

export const B2CPackagesModal: React.FC<B2CPackagesModalProps> = ({ isOpen, onClose }) => {
  const currentAdmin = useAuthStore((s) => s.admin)
  const isDirectAdmin =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === 'SUPER_ADMIN' ||
    currentAdmin?.role === 'ADMIN'
  const canManagePackages =
    isDirectAdmin ||
    currentAdmin?.role === 'ACCOUNTS' ||
    currentAdmin?.role === 'LEAD_HEAD'

  const { data: packages = [], isLoading } = useB2CPackages(true, { enabled: isOpen })
  const createPackageMutation = useCreateB2CPackage()
  const updatePackageMutation = useUpdateB2CPackage()

  const [isEditing, setIsEditing] = useState(false)
  const [selectedPackage, setSelectedPackage] = useState<B2CPackage | null>(null)

  // Form State
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [fixedPrice, setFixedPrice] = useState<number | ''>('')
  const [includedKm, setIncludedKm] = useState<number | ''>('')
  const [extraKmRate, setExtraKmRate] = useState<number | ''>('')
  const [includedWaitingMinutes, setIncludedWaitingMinutes] = useState<number | ''>('')
  const [excessWaitingRatePerMin, setExcessWaitingRatePerMin] = useState<number | ''>('')
  const [formError, setFormError] = useState<string | null>(null)

  const handleStartCreate = () => {
    setSelectedPackage(null)
    setName('')
    setDescription('')
    setFixedPrice('')
    setIncludedKm('')
    setExtraKmRate('')
    setIncludedWaitingMinutes('')
    setExcessWaitingRatePerMin('')
    setFormError(null)
    setIsEditing(true)
  }

  const handleStartEdit = (pkg: B2CPackage) => {
    setSelectedPackage(pkg)
    setName(pkg.name)
    setDescription(pkg.description || '')
    setFixedPrice(pkg.fixedPrice)
    setIncludedKm(pkg.includedKm)
    setExtraKmRate(pkg.extraKmRate)
    setIncludedWaitingMinutes(pkg.includedWaitingMinutes ?? '')
    setExcessWaitingRatePerMin(pkg.excessWaitingRatePerMin ?? '')
    setFormError(null)
    setIsEditing(true)
  }

  const handleCancelForm = () => {
    setIsEditing(false)
    setSelectedPackage(null)
    setFormError(null)
  }

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (name.trim().length < 2) {
      setFormError('Package name must be at least 2 characters.')
      return
    }
    if (fixedPrice === '' || Number(fixedPrice) <= 0) {
      setFormError('Fixed price must be a positive number.')
      return
    }
    if (includedKm === '' || Number(includedKm) <= 0) {
      setFormError('Included KM must be a positive number.')
      return
    }
    if (extraKmRate === '' || Number(extraKmRate) < 0) {
      setFormError('Extra KM rate cannot be negative.')
      return
    }

    try {
      if (selectedPackage) {
        const result = await updatePackageMutation.mutateAsync({
          id: selectedPackage.id,
          input: {
            name: name.trim(),
            description: description.trim() || undefined,
            fixedPrice: Number(fixedPrice),
            includedKm: Number(includedKm),
            extraKmRate: Number(extraKmRate),
            includedWaitingMinutes:
              includedWaitingMinutes === '' ? null : Number(includedWaitingMinutes),
            excessWaitingRatePerMin:
              excessWaitingRatePerMin === '' ? null : Number(excessWaitingRatePerMin),
          },
        })
        if ('pendingApproval' in result && result.pendingApproval) {
          toast.info(result.message || 'Pending Approval: package update sent to Admin.')
        } else {
          toast.success(`Package "${name.trim()}" updated successfully`)
        }
      } else {
        const result = await createPackageMutation.mutateAsync({
          name: name.trim(),
          description: description.trim() || undefined,
          fixedPrice: Number(fixedPrice),
          includedKm: Number(includedKm),
          extraKmRate: Number(extraKmRate),
          includedWaitingMinutes:
            includedWaitingMinutes === '' ? null : Number(includedWaitingMinutes),
          excessWaitingRatePerMin:
            excessWaitingRatePerMin === '' ? null : Number(excessWaitingRatePerMin),
        })
        if ('pendingApproval' in result && result.pendingApproval) {
          toast.info(result.message || 'Pending Approval: package creation sent to Admin.')
        } else {
          toast.success(`Package "${name.trim()}" created successfully`)
        }
      }
      setIsEditing(false)
      setSelectedPackage(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save package'
      setFormError(msg)
      toast.error(msg)
    }
  }

  const handleToggleActive = async (pkg: B2CPackage) => {
    if (!canManagePackages) return
    try {
      const result = await updatePackageMutation.mutateAsync({
        id: pkg.id,
        input: { isActive: !pkg.isActive },
      })
      if ('pendingApproval' in result && result.pendingApproval) {
        toast.info(result.message || 'Pending Approval: status change sent to Admin.')
      } else {
        toast.success(
          `Package "${pkg.name}" is now ${!pkg.isActive ? 'Active' : 'Inactive'}`
        )
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update package status'
      toast.error(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="B2C Retail Pricing Packages (FR-805, FR-806)"
      description="Configure standardized distance and waiting inclusions for retail B2C trips."
      className="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Role permission info */}
        {!isDirectAdmin && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {canManagePackages
                ? 'Package changes by non-Admin roles are submitted for Admin or Super Admin approval (FR-103).'
                : 'Only Administrators can configure or modify B2C packages (FR-103).'}
            </span>
          </div>
        )}

        {/* Action Header */}
        {!isEditing && canManagePackages && (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={handleStartCreate}
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Package</span>
            </Button>
          </div>
        )}

        {/* Upsert Form */}
        {isEditing ? (
          <form
            noValidate
            onSubmit={handleSubmitForm}
            className="p-4 bg-page border border-border rounded-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h4 className="text-sm font-bold text-text">
                {selectedPackage ? 'Edit B2C Package' : 'Create New B2C Package'}
              </h4>
              <button
                type="button"
                onClick={handleCancelForm}
                className="text-xs text-text-muted hover:text-text cursor-pointer"
              >
                Cancel
              </button>
            </div>

            {formError && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label htmlFor="b2c-pkg-name" className="font-semibold text-text">
                  Package Name *
                </label>
                <Input
                  id="b2c-pkg-name"
                  placeholder="e.g. City 4Hr / 40Km Package"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="b2c-pkg-desc" className="font-semibold text-text">
                  Description
                </label>
                <Input
                  id="b2c-pkg-desc"
                  placeholder="e.g. Standard city package with waiting inclusion"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="b2c-pkg-price" className="font-semibold text-text">
                  Base Fixed Price (₹) *
                </label>
                <Input
                  id="b2c-pkg-price"
                  type="number"
                  min={1}
                  step={10}
                  placeholder="800"
                  value={fixedPrice}
                  onChange={(e) =>
                    setFixedPrice(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="b2c-pkg-km" className="font-semibold text-text">
                  Included Distance (km) *
                </label>
                <Input
                  id="b2c-pkg-km"
                  type="number"
                  min={1}
                  step={1}
                  placeholder="40"
                  value={includedKm}
                  onChange={(e) =>
                    setIncludedKm(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="b2c-pkg-extra-km" className="font-semibold text-text">
                  Extra KM Rate (₹/km) *
                </label>
                <Input
                  id="b2c-pkg-extra-km"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="20"
                  value={extraKmRate}
                  onChange={(e) =>
                    setExtraKmRate(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="b2c-pkg-waiting-min" className="font-semibold text-text">
                  Included Waiting (minutes)
                </label>
                <Input
                  id="b2c-pkg-waiting-min"
                  type="number"
                  min={0}
                  placeholder="60"
                  value={includedWaitingMinutes}
                  onChange={(e) =>
                    setIncludedWaitingMinutes(
                      e.target.value === '' ? '' : Number(e.target.value)
                    )
                  }
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="b2c-pkg-excess-waiting" className="font-semibold text-text">
                  Excess Waiting Rate (₹/minute)
                </label>
                <Input
                  id="b2c-pkg-excess-waiting"
                  type="number"
                  min={0}
                  step={0.5}
                  placeholder="3"
                  value={excessWaitingRatePerMin}
                  onChange={(e) =>
                    setExcessWaitingRatePerMin(
                      e.target.value === '' ? '' : Number(e.target.value)
                    )
                  }
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={handleCancelForm}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-primary hover:bg-primary-dark text-white font-semibold"
                disabled={
                  createPackageMutation.isPending || updatePackageMutation.isPending
                }
              >
                {createPackageMutation.isPending || updatePackageMutation.isPending
                  ? 'Saving...'
                  : selectedPackage
                  ? 'Update Package'
                  : 'Create Package'}
              </Button>
            </div>
          </form>
        ) : null}

        {/* Packages List */}
        {isLoading ? (
          <div className="space-y-2 py-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-page rounded-xl animate-pulse" />
            ))}
          </div>
        ) : packages.length === 0 ? (
          <div className="p-8 text-center text-text-muted bg-page rounded-xl space-y-2">
            <Package className="w-8 h-8 mx-auto text-gray-400" />
            <p className="text-sm font-semibold text-text">No B2C packages configured yet</p>
            <p className="text-xs">
              {canManagePackages
                ? 'Click "Add Package" to create your first standardized B2C package.'
                : 'No pricing packages are currently available.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                data-testid={`b2c-package-card-${pkg.id}`}
                className="p-3.5 bg-surface border border-border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:border-purple-200"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-text">{pkg.name}</span>
                    {pkg.isActive ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 inline-flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </div>
                  {pkg.description && (
                    <p className="text-xs text-text-muted">{pkg.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted font-mono pt-0.5">
                    <span className="font-bold text-primary">₹{pkg.fixedPrice}</span>
                    <span>• {pkg.includedKm} km included</span>
                    <span>• Extra: ₹{pkg.extraKmRate}/km</span>
                    {pkg.includedWaitingMinutes != null && (
                      <span>• Waiting: {pkg.includedWaitingMinutes} mins incl.</span>
                    )}
                    {pkg.excessWaitingRatePerMin != null && (
                      <span>(₹{pkg.excessWaitingRatePerMin}/min extra)</span>
                    )}
                  </div>
                </div>

                {canManagePackages && (
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStartEdit(pkg)}
                      className="text-xs h-8 px-2.5 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-primary" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleToggleActive(pkg)}
                      className="text-xs h-8 px-2.5"
                    >
                      {pkg.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-border">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
