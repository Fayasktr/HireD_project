import React, { useState } from 'react'
import { UserCheck, CreditCard, ArrowRight, ArrowLeft, Plus, Trash2, IndianRupee } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { PhoneInput } from '@/Components/Ui/PhoneInput'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { RegionMultiSelect } from '@/Features/B2B/Components/RegionMultiSelect'
import {
  createCompanySchema,
  formatInternationalPhone,
  type CreateCompanyFormValues,
} from '@/Features/B2B/Schemas/CompanySchemas'
import { useCreateCompany } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { ClientPriceChartBand } from '@/Features/B2B/Types'

interface CreateCompanyModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const DEFAULT_CUSTOM_BANDS: ClientPriceChartBand[] = [
  { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
  { minDistanceKm: 10, maxDistanceKm: null, baseFare: 400, ratePerKm: 20 },
]

export const CreateCompanyModal: React.FC<CreateCompanyModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState<1 | 2>(1)
  const [countryCode, setCountryCode] = useState('+91')
  const [formData, setFormData] = useState<CreateCompanyFormValues>({
    name: '',
    billingAddress: '',
    spocName: '',
    spocEmail: '',
    spocPhone: '',
    notes: '',
    creditLimit: 0,
    regionIds: [],
    useCustomPriceChart: false,
    clientPriceChart: {
      name: '',
      bands: DEFAULT_CUSTOM_BANDS,
    },
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const createCompanyMutation = useCreateCompany()

  const resetForm = () => {
    setStep(1)
    setCountryCode('+91')
    setFormData({
      name: '',
      billingAddress: '',
      spocName: '',
      spocEmail: '',
      spocPhone: '',
      notes: '',
      creditLimit: 0,
      regionIds: [],
      useCustomPriceChart: false,
      clientPriceChart: {
        name: '',
        bands: DEFAULT_CUSTOM_BANDS,
      },
    })
    setErrors({})
    setApiError(null)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const validateStep1 = (): boolean => {
    const partialData: CreateCompanyFormValues = {
      name: formData.name,
      billingAddress: formData.billingAddress,
      spocName: formData.spocName,
      spocEmail: formData.spocEmail,
      spocPhone: formData.spocPhone,
      notes: formData.notes,
      creditLimit: 0,
      regionIds: [],
      useCustomPriceChart: false,
    }
    const result = createCompanySchema.safeParse(partialData)
    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path && ['name', 'billingAddress', 'spocName', 'spocEmail', 'spocPhone'].includes(path)) {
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
    } else {
      toast.warning('Please review and correct the highlighted fields before proceeding.')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    const payloadToValidate: CreateCompanyFormValues = {
      ...formData,
      creditLimit: Number(formData.creditLimit ?? 0),
      regionIds: formData.regionIds ?? [],
      clientPriceChart: formData.useCustomPriceChart
        ? {
            name:
              formData.clientPriceChart?.name?.trim() ||
              `${formData.name.trim() || 'Company'} Custom Rate Chart`,
            bands: (formData.clientPriceChart?.bands || DEFAULT_CUSTOM_BANDS).map((b) => ({
              minDistanceKm: Number(b.minDistanceKm),
              maxDistanceKm:
                b.maxDistanceKm !== null && b.maxDistanceKm !== undefined
                  ? Number(b.maxDistanceKm)
                  : null,
              ratePerKm: Number(b.ratePerKm),
              baseFare: Number(b.baseFare),
            })),
          }
        : undefined,
    }

    const result = createCompanySchema.safeParse(payloadToValidate)

    if (!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const path = issue.path[0]?.toString()
        if (path) fieldErrors[path] = issue.message
      })
      setErrors(fieldErrors)
      toast.warning('Please review and correct the highlighted fields before submitting.')
      if (
        fieldErrors.name ||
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
        name: payloadToValidate.name.trim(),
        billingAddress: payloadToValidate.billingAddress.trim(),
        spocName: payloadToValidate.spocName.trim(),
        spocEmail: payloadToValidate.spocEmail.trim(),
        spocPhone: formatInternationalPhone(countryCode, payloadToValidate.spocPhone),
        notes: payloadToValidate.notes?.trim() || undefined,
        creditLimit: payloadToValidate.creditLimit,
        regionIds: payloadToValidate.regionIds,
        clientPriceChart: payloadToValidate.clientPriceChart,
      })
      toast.success(`Corporate account for "${payloadToValidate.name.trim()}" onboarded successfully`)
      handleClose()
      onSuccess?.()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to onboard corporate partner.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  const customBands = formData.clientPriceChart?.bands || DEFAULT_CUSTOM_BANDS

  const updateBandField = (
    idx: number,
    field: keyof ClientPriceChartBand,
    rawValue: string
  ) => {
    const nextBands = customBands.map((band, i) => {
      if (i !== idx) return band
      if (field === 'maxDistanceKm') {
        return { ...band, maxDistanceKm: rawValue.trim() === '' ? null : Number(rawValue) }
      }
      return { ...band, [field]: Number(rawValue) || 0 }
    })
    setFormData((prev) => ({
      ...prev,
      clientPriceChart: {
        name: prev.clientPriceChart?.name || '',
        bands: nextBands,
      },
    }))
  }

  const addCustomBand = () => {
    const last = customBands[customBands.length - 1]
    const nextMin = last?.maxDistanceKm ?? (last ? last.minDistanceKm + 10 : 0)
    setFormData((prev) => ({
      ...prev,
      clientPriceChart: {
        name: prev.clientPriceChart?.name || '',
        bands: [
          ...customBands,
          { minDistanceKm: nextMin, maxDistanceKm: null, baseFare: 0, ratePerKm: 18 },
        ],
      },
    }))
  }

  const removeCustomBand = (idx: number) => {
    if (customBands.length <= 1) return
    setFormData((prev) => ({
      ...prev,
      clientPriceChart: {
        name: prev.clientPriceChart?.name || '',
        bands: customBands.filter((_, i) => i !== idx),
      },
    }))
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Onboard Corporate Partner"
      description="Register a new commercial fleet partner with credit limits and operating regions."
      className="max-w-3xl"
    >
      {/* Wizard Step Stepper */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-5 mb-6">
        <div className="flex items-center gap-3.5">
          <div
            className={`flex items-center justify-center w-9 h-9 rounded-full font-bold text-xs transition-colors shadow-2xs ${
              step >= 1
                ? 'bg-[#6F2794] text-white'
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
                ? 'bg-[#6F2794] text-white'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            2
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">Credit, Regions & Tariff</p>
            <p className="text-xs text-gray-400">Revolving credit & operating hubs</p>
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
            <Input
              label="Corporate Legal Name"
              placeholder="e.g. Metro Retail Pvt Ltd"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={errors.name}
              required
            />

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
                <div className="w-8 h-8 rounded-xl bg-[#F3E8FA] border border-[#E9D5FF] flex items-center justify-center text-[#6F2794] shrink-0">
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

                <PhoneInput
                  label="Phone Number"
                  placeholder="e.g. 9876543201"
                  countryCode={countryCode}
                  onCountryCodeChange={setCountryCode}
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
              <Button type="button" onClick={handleNext} className="gap-2 bg-[#6F2794] hover:bg-[#5E207E] text-white">
                <span>Next: Credit &amp; Regions</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            {/* Revolving Credit Limit */}
            <div className="p-5 bg-[#FAF5FF] border border-[#E9D5FF] rounded-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#6F2794]" />
                    <span>Initial Revolving Credit Limit (₹)</span>
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Set to ₹0 to disable credit-hold enforcement, or enter a limit to enable revolving credit checks.
                  </p>
                </div>
              </div>

              <Input
                label="Revolving Credit Limit (INR)"
                type="number"
                min={0}
                max={1000000000}
                step={1000}
                placeholder="e.g. 150000"
                value={String(formData.creditLimit ?? 0)}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    creditLimit: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                error={errors.creditLimit}
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-gray-500">Quick Limits:</span>
                {[0, 50000, 150000, 500000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, creditLimit: preset }))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      formData.creditLimit === preset
                        ? 'bg-[#6F2794] text-white border-[#6F2794]'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {preset === 0 ? '₹0 (No Limit)' : `₹${preset.toLocaleString('en-IN')}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Operating Regions */}
            <div className="p-5 bg-slate-50/60 border border-gray-200/80 rounded-2xl">
              <RegionMultiSelect
                selectedIds={formData.regionIds || []}
                onChange={(regionIds) => setFormData((prev) => ({ ...prev, regionIds }))}
                error={errors.regionIds}
              />
            </div>

            {/* Optional Custom Client Price Chart */}
            <div className="p-5 bg-white border border-gray-200/80 rounded-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-[#6F2794]" />
                    <span>Client Price Chart</span>
                  </h4>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Uses Global Default Rate Card unless a custom override is configured below.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.useCustomPriceChart)}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        useCustomPriceChart: e.target.checked,
                      }))
                    }
                    className="rounded border-gray-300 text-[#6F2794] accent-[#6F2794] focus:ring-[#6F2794]"
                  />
                  <span>Configure Custom Rate Card Now</span>
                </label>
              </div>

              {formData.useCustomPriceChart && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <Input
                    label="Custom Chart Name"
                    placeholder={`e.g. ${formData.name || 'Partner'} Custom Tariff`}
                    value={formData.clientPriceChart?.name || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        clientPriceChart: {
                          name: e.target.value,
                          bands: prev.clientPriceChart?.bands || DEFAULT_CUSTOM_BANDS,
                        },
                      }))
                    }
                  />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-600">Distance Bands</span>
                      <button
                        type="button"
                        onClick={addCustomBand}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#6F2794] hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Band
                      </button>
                    </div>

                    {customBands.map((band, idx) => (
                      <div key={idx} className="grid grid-cols-5 gap-2 items-center">
                        <input
                          type="number"
                          min={0}
                          placeholder="Min km"
                          aria-label={`Band ${idx + 1} min km`}
                          value={band.minDistanceKm}
                          onChange={(e) => updateBandField(idx, 'minDistanceKm', e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Max (empty=∞)"
                          aria-label={`Band ${idx + 1} max km`}
                          value={band.maxDistanceKm ?? ''}
                          onChange={(e) => updateBandField(idx, 'maxDistanceKm', e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Base ₹"
                          aria-label={`Band ${idx + 1} base fare`}
                          value={band.baseFare}
                          onChange={(e) => updateBandField(idx, 'baseFare', e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="₹/km"
                          aria-label={`Band ${idx + 1} rate per km`}
                          value={band.ratePerKm}
                          onChange={(e) => updateBandField(idx, 'ratePerKm', e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeCustomBand(idx)}
                          disabled={customBands.length <= 1}
                          aria-label={`Remove band ${idx + 1}`}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg disabled:opacity-30 justify-self-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
                  className="bg-[#6F2794] hover:bg-[#5E207E] text-white"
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
