import React, { useState } from 'react'
import {
  History,
  TrendingUp,
  ShieldCheck,
  Calendar,
} from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { Badge } from '@/Components/Ui/Badge'
import { useScheduleCommissionUpdate } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Company } from '@/Features/B2B/Types'

interface CommissionConfigModalProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

interface CommissionConfigContentProps {
  company: Company
  onClose: () => void
  onSuccess?: () => void
}

function getDefaultTomorrow(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

function CommissionConfigContent({
  company,
  onClose,
  onSuccess,
}: CommissionConfigContentProps) {
  const initialDriver = company.activeCommissionConfig?.driverSharePct ?? 30
  const [driverSharePct, setDriverSharePct] = useState<number>(initialDriver)
  const [effectiveFrom, setEffectiveFrom] = useState<string>(getDefaultTomorrow())
  const [rationale, setRationale] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'schedule' | 'history'>('schedule')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const scheduleMutation = useScheduleCommissionUpdate(company.id)
  const hiredSharePct = Number((100 - driverSharePct).toFixed(2))

  const handleDriverChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val * 100) / 100))
    setDriverSharePct(clamped)
    if (errors.split) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next.split
        return next
      })
    }
  }

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {}

    if (Math.abs(driverSharePct + hiredSharePct - 100) > 0.001) {
      nextErrors.split = 'Split percentages must sum to exactly 100.00%'
    }

    if (!effectiveFrom) {
      nextErrors.effectiveFrom = 'Effective date and time is required'
    } else {
      const selected = new Date(effectiveFrom).getTime()
      if (isNaN(selected) || selected <= Date.now()) {
        nextErrors.effectiveFrom = 'Effective date must be set in the future'
      }
    }

    if (!rationale.trim() || rationale.trim().length < 5) {
      nextErrors.rationale = 'Commercial rationale must be at least 5 characters'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    if (!validate()) {
      toast.warning('Please review and correct the split configuration fields.')
      return
    }

    try {
      await scheduleMutation.mutateAsync({
        driverSharePct,
        hiredSharePct,
        effectiveFrom: new Date(effectiveFrom).toISOString(),
        rationale: rationale.trim(),
      })
      toast.edit(`Commercial split for "${company.name}" scheduled successfully`)
      onClose()
      onSuccess?.()
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to schedule rate update.')
      setApiError(msg)
      toast.error(msg)
    }
  }

  const historyList = company.commissionHistory || []

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-100 gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className={`pb-3.5 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === 'schedule'
              ? 'border-[#4F46E5] text-[#4F46E5]'
              : 'border-transparent text-gray-400 hover:text-gray-700'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Configure Split & Rates</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`pb-3.5 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === 'history'
              ? 'border-[#4F46E5] text-[#4F46E5]'
              : 'border-transparent text-gray-400 hover:text-gray-700'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Split History & Audit ({historyList.length})</span>
        </button>
      </div>

      {apiError && (
        <Alert variant="error" className="mb-4">
          {apiError}
        </Alert>
      )}

      {activeTab === 'schedule' ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Immutability Notice Banner */}
          <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2xl flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#4F46E5] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-gray-900">
                Forward-Looking Immutability Invariant
              </p>
              <p className="text-xs text-gray-600 leading-relaxed font-normal">
                Prior settled trips retain the rate snapshot active at order creation. This update takes effect strictly for trips created after the specified timestamp.
              </p>
            </div>
          </div>

          {/* Split Adjustment Controls */}
          <div className="p-6 sm:p-7 bg-indigo-50/30 border border-indigo-100 rounded-2xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Payout Allocation Constraint
              </span>
              <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-700 self-start sm:self-auto">
                Total: {(driverSharePct + hiredSharePct).toFixed(2)}%
              </span>
            </div>

            {/* Quick Presets */}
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
                  onClick={() => handleDriverChange(preset.driver)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    driverSharePct === preset.driver
                      ? 'bg-[#4F46E5] text-white shadow-2xs'
                      : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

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
                    value={driverSharePct}
                    onChange={(e) => handleDriverChange(parseFloat(e.target.value) || 0)}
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
                    value={hiredSharePct}
                    disabled
                    className="w-full px-4 py-2.5 text-xl font-bold rounded-xl border border-gray-200 bg-gray-100/70 text-gray-500 cursor-not-allowed"
                  />
                  <span className="absolute right-4 top-3 text-sm text-gray-400 font-bold">%</span>
                </div>
              </div>
            </div>

            {errors.split && (
              <p className="text-xs font-medium text-rose-600">{errors.split}</p>
            )}

            {/* Slider */}
            <div className="space-y-2.5">
              <input
                type="range"
                min="0"
                max="100"
                step="0.5"
                value={driverSharePct}
                onChange={(e) => handleDriverChange(parseFloat(e.target.value))}
                className="w-full h-2.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F46E5]"
              />
              <div className="flex justify-between text-xs font-semibold text-gray-400 px-1">
                <span>0% (Driver)</span>
                <span>50 / 50</span>
                <span>100% (Driver)</span>
              </div>
            </div>

            {/* Order Settlement Simulation */}
            <div className="p-5 bg-white rounded-2xl border border-indigo-100/90 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Simulated Sample Order Settlement (₹10,000 Gross)
                </p>
                <span className="text-xs text-gray-400 font-medium">Automatic Net Split</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-100">
                  <span className="text-xs font-medium text-emerald-700">Driver Share ({driverSharePct}%)</span>
                  <p className="text-2xl font-extrabold text-emerald-900 mt-1">
                    ₹{(10000 * (driverSharePct / 100)).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-100">
                  <span className="text-xs font-medium text-indigo-700">HireD Share ({hiredSharePct}%)</span>
                  <p className="text-2xl font-extrabold text-indigo-900 mt-1">
                    ₹{(10000 * (hiredSharePct / 100)).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Effective From Date Picker */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>Effective From (Future Timestamp) *</span>
            </label>
            <input
              type="datetime-local"
              value={effectiveFrom}
              onChange={(e) => {
                setEffectiveFrom(e.target.value)
                if (errors.effectiveFrom) {
                  setErrors((prev) => {
                    const next = { ...prev }
                    delete next.effectiveFrom
                    return next
                  })
                }
              }}
              min={getDefaultTomorrow()}
              className="w-full p-3 text-sm rounded-xl border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
              required
            />
            {errors.effectiveFrom ? (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.effectiveFrom}</p>
            ) : (
              <p className="mt-1.5 text-xs text-gray-400">
                Rates apply strictly to commercial dispatch requests submitted after this moment.
              </p>
            )}
          </div>

          <Textarea
            label="Commercial Rationale / Contract Reference *"
            placeholder="e.g. Annual volume incentive tier revision per Schedule B of Master Services Agreement..."
            value={rationale}
            onChange={(e) => {
              setRationale(e.target.value)
              if (errors.rationale) {
                setErrors((prev) => {
                  const next = { ...prev }
                  delete next.rationale
                  return next
                })
              }
            }}
            error={errors.rationale}
            rows={3}
            required
          />

          <div className="flex items-center justify-end gap-3.5 pt-5 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={scheduleMutation.isPending}
              className="bg-[#4F46E5] hover:bg-[#4338CA] text-white"
            >
              Confirm Rate Schedule
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-gray-400">
            Audit history of past and forward-scheduled commercial rate tiers.
          </p>

          <div className="border border-gray-200/80 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70 text-gray-400 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Effective Date</th>
                  <th className="py-3 px-4">Driver %</th>
                  <th className="py-3 px-4">HireD %</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {historyList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      No prior rate modifications recorded.
                    </td>
                  </tr>
                ) : (
                  historyList.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-gray-50/50">
                      <td className="py-3 px-4 font-mono">
                        {new Date(item.effectiveFrom).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">
                        {item.driverSharePct}%
                      </td>
                      <td className="py-3 px-4 font-bold text-indigo-700">
                        {item.hiredSharePct}%
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            item.status === 'ACTIVE'
                              ? 'success'
                              : item.status === 'SCHEDULED'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-gray-600 max-w-xs truncate" title={item.rationale}>
                        {item.rationale || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-100">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export const CommissionConfigModal: React.FC<CommissionConfigModalProps> = ({
  company,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen || !company) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Payout Split Configuration"
      description={`Manage payout splits and forward-looking rates for ${company.name}.`}
      className="max-w-3xl"
    >
      <CommissionConfigContent
        key={company.id}
        company={company}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  )
}
