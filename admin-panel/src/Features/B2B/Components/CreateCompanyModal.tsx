import React, { useState } from 'react'
import { UserCheck, Percent, ArrowRight, ArrowLeft } from 'lucide-react'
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
  const [simulationAmount, setSimulationAmount] = useState<number>(10000)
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
    setSimulationAmount(10000)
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
    setApiError(null)
    if (validateStep1()) {
      setStep(2)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    const result = createCompanySchema.safeParse({
      ...formData,
      gstin: formData.gstin.toUpperCase(),
    })

    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path) fieldErrors[path] = issue.message
      })
      setErrors(fieldErrors)
      if (
        fieldErrors.name ||
        fieldErrors.gstin ||
        fieldErrors.billingAddress ||
        fieldErrors.spocName ||
        fieldErrors.spocEmail ||
        fieldErrors.spocPhone
      ) {
        setStep(1)
      }
      return
    }

    try {
      await createCompanyMutation.mutateAsync({
        ...formData,
        gstin: formData.gstin.toUpperCase(),
      })
      handleClose()
      onSuccess?.()
    } catch (err: unknown) {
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
      className="max-w-3xl"
    >
      {/* Wizard Step Stepper */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-5 mb-6">
        <div className="flex items-center gap-3.5">
          <div
            className={`flex items-center justify-center w-9 h-9 rounded-full font-bold text-xs transition-colors shadow-2xs ${
              step >= 1
                ? 'bg-[#4F46E5] text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            1
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">Corporate & SPOC Profile</p>
            <p className="text-xs text-gray-400">Legal entity & contact information</p>
          </div>
        </div>

        <div className="flex-1 mx-6 h-0.5 bg-gray-200/80 rounded-full max-w-xs hidden sm:block" />

        <div className="flex items-center gap-3.5">
          <div
            className={`flex items-center justify-center w-9 h-9 rounded-full font-bold text-xs transition-colors shadow-2xs ${
              step === 2
                ? 'bg-[#4F46E5] text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            2
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">Contract Payout Split</p>
            <p className="text-xs text-gray-400">Driver & platform revenue share</p>
          </div>
        </div>
      </div>

      {apiError && (
        <Alert variant="error" className="mb-6">
          {apiError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {step === 1 && (
          <div className="space-y-6">
            {/* Corporate Profile Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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
                className="font-mono uppercase tracking-wide"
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
              rows={3}
            />

            {/* SPOC Card Container */}
            <div className="p-6 bg-slate-50/60 border border-gray-200/80 rounded-2xl space-y-4.5">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5] shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    Primary Single Point of Contact (SPOC)
                  </h4>
                  <p className="text-[11px] text-gray-400 font-normal">
                    Authorized company contact for operational dispatches & billing invoices
                  </p>
                </div>
              </div>

              <Input
                label="SPOC Full Name"
                placeholder="e.g. Vikram Malhotra"
                value={formData.spocName}
                onChange={(e) => setFormData({ ...formData, spocName: e.target.value })}
                error={errors.spocName}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  placeholder="e.g. 9876543201"
                  value={formData.spocPhone}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
                    setFormData({ ...formData, spocPhone: digits })
                  }}
                  error={errors.spocPhone}
                  maxLength={10}
                  helperText="10-digit mobile number"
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

            <div className="flex items-center justify-end gap-3 pt-5 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="button" onClick={handleNext} className="gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white">
                <span>Next: Configure Split</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="p-6 sm:p-7 bg-indigo-50/30 border border-indigo-100 rounded-2xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold text-gray-900 flex items-center gap-2">
                    <Percent className="w-4 h-4 text-[#4F46E5]" />
                    <span>Mandatory Contract Revenue Split</span>
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Invariant: Driver Share + HireD Share must equal exactly 100.00%.
                  </p>
                </div>
                <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-700 self-start sm:self-auto">
                  Total: {(formData.driverSharePct + formData.hiredSharePct).toFixed(2)}%
                </span>
              </div>

              {/* Preset Split Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-gray-500 font-semibold mr-1">Quick Presets:</span>
                {[
                  { label: '20 / 80', driver: 20 },
                  { label: '30 / 70', driver: 30 },
                  { label: '35 / 65', driver: 35 },
                  { label: '40 / 60', driver: 40 },
                  { label: '50 / 50', driver: 50 },
                ].map((preset) => (
                  <button
                    key={preset.driver}
                    type="button"
                    onClick={() => handleDriverSplitChange(preset.driver)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      formData.driverSharePct === preset.driver
                        ? 'bg-[#4F46E5] text-white shadow-2xs'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Dual Percentage Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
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
                      className="w-full px-4 py-2.5 text-xl font-bold rounded-xl border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                    <span className="absolute right-4 top-3 text-sm text-gray-400 font-bold">%</span>
                  </div>
                </div>

                <div className="bg-gray-50/80 p-5 rounded-2xl border border-gray-200/70 space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">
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
                      className="w-full px-4 py-2.5 text-xl font-bold rounded-xl border border-gray-200 bg-gray-100/70 text-gray-500 cursor-not-allowed"
                    />
                    <span className="absolute right-4 top-3 text-sm text-gray-400 font-bold">%</span>
                  </div>
                </div>
              </div>

              {/* Visual Split Range Slider */}
              <div className="space-y-2.5">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={formData.driverSharePct}
                  onChange={(e) => handleDriverSplitChange(parseFloat(e.target.value))}
                  className="w-full h-2.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F46E5]"
                />
                <div className="flex justify-between text-xs font-semibold text-gray-400 px-1">
                  <span>0% (Driver)</span>
                  <span>50 / 50</span>
                  <span>100% (Driver)</span>
                </div>
              </div>

              {/* Sample Order Simulation Preview */}
              <div className="p-5 bg-white rounded-2xl border border-indigo-100/90 shadow-2xs space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                      Simulated Sample Order Settlement (Order: ₹{simulationAmount.toLocaleString('en-IN')} Gross)
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Illustrative benchmark. Actual order payouts are dynamically calculated based on the specific freight fare.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 self-start sm:self-auto">
                    <span className="text-[11px] text-gray-400 font-medium">Test Value:</span>
                    {[5000, 10000, 25000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSimulationAmount(amt)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                          simulationAmount === amt
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        ₹{amt / 1000}k
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-100">
                    <span className="text-xs font-medium text-emerald-700">Driver Payout ({formData.driverSharePct}%)</span>
                    <p className="text-2xl font-extrabold text-emerald-900 mt-1">
                      ₹{Math.round(simulationAmount * (formData.driverSharePct / 100)).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-100">
                    <span className="text-xs font-medium text-indigo-700">HireD Revenue ({formData.hiredSharePct}%)</span>
                    <p className="text-2xl font-extrabold text-indigo-900 mt-1">
                      ₹{Math.round(simulationAmount * (formData.hiredSharePct / 100)).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-5 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={() => setStep(1)} className="gap-2">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Button>
              <div className="flex items-center gap-3">
                <Button type="button" variant="secondary" onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={createCompanyMutation.isPending}
                  className="bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                >
                  Complete Onboarding
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
