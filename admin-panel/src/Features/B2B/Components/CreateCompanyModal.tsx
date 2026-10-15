import React, { useState } from 'react'
import { UserCheck, Percent, ArrowRight, ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { createCompanySchema, type CreateCompanyFormValues } from '@/Features/B2B/Schemas/CompanySchemas'
import { useCreateCompany } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'

interface CreateCompanyModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const CreateCompanyModal: React.FC<CreateCompanyModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState<1 | 2>(1)
  const [formData, setFormData] = useState<CreateCompanyFormValues>({
    name: '',
    gstin: '',
    billingAddress: '',
    spocName: '',
    spocEmail: '',
    spocPhone: '',
    driverSharePct: 30,
    hiredSharePct: 70,
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const createCompanyMutation = useCreateCompany()

  const resetForm = () => {
    setStep(1)
    setFormData({
      name: '',
      gstin: '',
      billingAddress: '',
      spocName: '',
      spocEmail: '',
      spocPhone: '',
      driverSharePct: 30,
      hiredSharePct: 70,
      notes: '',
    })
    setErrors({})
    setApiError(null)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleDriverSplitChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val * 100) / 100))
    const hired = Math.round((100 - clamped) * 100) / 100
    setFormData((prev) => ({
      ...prev,
      driverSharePct: clamped,
      hiredSharePct: hired,
    }))
  }

  const validateStep1 = (): boolean => {
    const partialData = {
      name: formData.name,
      gstin: formData.gstin.toUpperCase(),
      billingAddress: formData.billingAddress,
      spocName: formData.spocName,
      spocEmail: formData.spocEmail,
      spocPhone: formData.spocPhone,
      driverSharePct: 30,
      hiredSharePct: 70,
      notes: formData.notes,
    }
    const result = createCompanySchema.safeParse(partialData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path && path !== 'driverSharePct' && path !== 'hiredSharePct') {
          fieldErrors[path] = issue.message
        }
      })
      setErrors(fieldErrors)
      return Object.keys(fieldErrors).length === 0
    }
    setErrors({})
    return true
  }

  const handleNext = () => {
    if (validateStep1()) {
      setStep(2)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    const result = createCompanySchema.safeParse(formData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path) fieldErrors[path] = issue.message
      })
      setErrors(fieldErrors)
      return
    }

    try {
      await createCompanyMutation.mutateAsync({
        ...formData,
        gstin: formData.gstin.toUpperCase().trim(),
      })
      handleClose()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to onboard corporate partner.')
      setApiError(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Onboard Corporate Partner"
      description="Register a new commercial fleet partner with GSTIN billing credentials and baseline contract rates."
      className="max-w-2xl"
    >
      {/* Wizard Step Stepper */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-5">
        <div className="flex items-center gap-3">
          <div
            className={`flex items-center justify-center w-8 h-8 rounded-full font-semibold text-xs transition-colors ${
              step >= 1
                ? 'bg-violet-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}
          >
            1
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Corporate & SPOC Profile</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Legal entity & contact info</p>
          </div>
        </div>

        <div className="w-12 h-0.5 bg-slate-200 dark:bg-slate-700" />

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center justify-center w-8 h-8 rounded-full font-semibold text-xs transition-colors ${
              step === 2
                ? 'bg-violet-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}
          >
            2
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Contract Payout Split</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Driver & platform shares</p>
          </div>
        </div>
      </div>

      {apiError && (
        <Alert variant="error" className="mb-4">
          {apiError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Corporate Legal Name"
                placeholder="e.g. Metro Retail Pvt Ltd"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                error={errors.name}
                required
              />

              <Input
                label="GSTIN (15 Characters)"
                placeholder="e.g. 29ABCDE1234F1Z5"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                error={errors.gstin}
                required
                className="font-mono uppercase"
                maxLength={15}
              />
            </div>

            <Textarea
              label="Billing Address"
              placeholder="e.g. Plot 42, Industrial Area Phase II, Bangalore, KA 560058"
              value={formData.billingAddress}
              onChange={(e) => setFormData({ ...formData, billingAddress: e.target.value })}
              error={errors.billingAddress}
              required
              rows={2}
            />

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-violet-600" />
                Primary Single Point of Contact (SPOC)
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="SPOC Full Name"
                  placeholder="e.g. Vikram Malhotra"
                  value={formData.spocName}
                  onChange={(e) => setFormData({ ...formData, spocName: e.target.value })}
                  error={errors.spocName}
                  required
                />

                <Input
                  label="SPOC Work Email"
                  type="email"
                  placeholder="e.g. ops@metroretail.com"
                  value={formData.spocEmail}
                  onChange={(e) => setFormData({ ...formData, spocEmail: e.target.value })}
                  error={errors.spocEmail}
                  required
                />

                <Input
                  label="Phone Number"
                  placeholder="e.g. +919876543201"
                  value={formData.spocPhone}
                  onChange={(e) => setFormData({ ...formData, spocPhone: e.target.value })}
                  error={errors.spocPhone}
                  required
                />
              </div>
            </div>

            <Textarea
              label="Operational / SLA Notes (Optional)"
              placeholder="e.g. Standard 30-day payment cycle; require temperature-controlled 14ft containers."
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={2}
            />

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="button" onClick={handleNext} className="gap-1.5">
                Next: Configure Split <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Percent className="w-4 h-4 text-violet-600" />
                    Mandatory Contract Revenue Split
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Invariant: Driver Share + HireD Share must equal exactly 100.00%.
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300">
                    Total: {(formData.driverSharePct + formData.hiredSharePct).toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* Dual Slider / Input Controls */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Driver Share (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={formData.driverSharePct}
                      onChange={(e) => handleDriverSplitChange(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-violet-500 font-semibold"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-semibold">%</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    HireD Platform Share (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={formData.hiredSharePct}
                      disabled
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold cursor-not-allowed"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-semibold">%</span>
                  </div>
                </div>
              </div>

              {/* Visual Split Slider */}
              <div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={formData.driverSharePct}
                  onChange={(e) => handleDriverSplitChange(parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-violet-600"
                />
              </div>

              {/* Sample Order Simulation Preview */}
              <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Sample Freight Split Simulation (Order: ₹10,000)
                </p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    Driver Payout ({formData.driverSharePct}%): ₹{(10000 * (formData.driverSharePct / 100)).toLocaleString('en-IN')}
                  </span>
                  <span className="text-violet-600 dark:text-violet-400 font-semibold">
                    HireD Revenue ({formData.hiredSharePct}%): ₹{(10000 * (formData.hiredSharePct / 100)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                <strong>Rate Immutability:</strong> This initial split will automatically apply to all future orders placed by this company. When trips complete, the applied rate is frozen into an immutable payroll snapshot.
              </span>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="secondary" onClick={() => setStep(1)} className="gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <div className="flex items-center gap-3">
                <Button type="button" variant="secondary" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={createCompanyMutation.isPending} className="gap-1.5">
                  <Check className="w-4 h-4" /> Complete Onboarding
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
