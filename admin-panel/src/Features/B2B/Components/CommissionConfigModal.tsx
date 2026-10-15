import React, { useState } from 'react'
import {
  History,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import { Badge } from '@/Components/Ui/Badge'
import { useScheduleCommissionUpdate } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company } from '@/Features/B2B/Types/Index'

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
      nextErrors.rationale = 'Rationale must be at least 5 characters (e.g. Annual contract renewal)'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    if (!validate()) return

    try {
      const isoDate = new Date(effectiveFrom).toISOString()
      await scheduleMutation.mutateAsync({
        driverSharePct,
        hiredSharePct,
        effectiveFrom: isoDate,
        rationale: rationale.trim(),
      })
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      setApiError(getApiErrorMessage(err))
    }
  }

  // Simulation values based on ₹10,000 order
  const sampleGross = 10000
  const simDriver = (sampleGross * driverSharePct) / 100
  const simHired = (sampleGross * hiredSharePct) / 100

  return (
    <div className="space-y-4 pt-1">
      {/* Tab Toggle */}
      <div className="flex border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            activeTab === 'schedule'
              ? 'border-brand text-brand'
              : 'border-transparent text-text-muted hover:text-text'
          }`}
        >
          Schedule Rate
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'border-brand text-brand'
              : 'border-transparent text-text-muted hover:text-text'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Rate History & Audit</span>
          {company.commissionHistory && company.commissionHistory.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-page border border-border">
              {company.commissionHistory.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'schedule' ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {apiError && <Alert variant="error">{apiError}</Alert>}

          {/* Current Rate Banner */}
          <div className="p-3 bg-surface border border-border rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs text-text-muted">Current Active Split</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-sm font-bold text-text">
                  Driver: {company.activeCommissionConfig?.driverSharePct ?? 30}%
                </span>
                <span className="text-xs text-text-muted">•</span>
                <span className="text-sm font-bold text-brand">
                  HireD: {company.activeCommissionConfig?.hiredSharePct ?? 70}%
                </span>
              </div>
            </div>
            <Badge variant="success">Active</Badge>
          </div>

          {/* Invariant Info Callout */}
          <div className="p-3 bg-brand/5 border border-brand/20 rounded-xl text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-brand">
              <ShieldCheck className="w-4 h-4" />
              <span>Forward-Looking Immutability Invariant</span>
            </div>
            <p className="text-text-muted">
              Rate changes apply strictly to orders created on or after the effective timestamp.
              Settled trips, in-flight orders, and historical payroll snapshots remain permanently preserved.
            </p>
          </div>

          {/* Split Sliders */}
          <div className="space-y-3 p-4 bg-page/50 border border-border rounded-xl">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-text uppercase tracking-wider">
                New Split Allocation
              </label>
              <span className="text-xs font-mono font-medium text-text-muted">
                Total: {(driverSharePct + hiredSharePct).toFixed(1)}% / 100.0%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-text">Driver Payout</span>
                  <span className="font-bold text-text">{driverSharePct}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={driverSharePct}
                  onChange={(e) => handleDriverChange(parseFloat(e.target.value))}
                  className="w-full accent-brand cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-text">HireD Platform Share</span>
                  <span className="font-bold text-brand">{hiredSharePct}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={hiredSharePct}
                  onChange={(e) => handleDriverChange(100 - parseFloat(e.target.value))}
                  className="w-full accent-brand cursor-pointer"
                />
              </div>
            </div>

            {errors.split && <p className="text-xs text-danger">{errors.split}</p>}

            {/* Simulation Box */}
            <div className="pt-2 border-t border-border/60">
              <div className="flex items-center gap-1 text-[11px] text-text-muted mb-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-brand" />
                <span>Simulated Sample Order Settlement (₹10,000 Gross)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 bg-surface rounded-lg border border-border">
                  <span className="text-text-muted block text-[10px]">Driver Remittance</span>
                  <span className="font-bold text-text">₹{simDriver.toLocaleString('en-IN')}</span>
                </div>
                <div className="p-2 bg-surface rounded-lg border border-border">
                  <span className="text-text-muted block text-[10px]">Platform Commission</span>
                  <span className="font-bold text-brand">₹{simHired.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Effective From and Rationale */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-text mb-1">
                Effective Date & Time (Future) *
              </label>
              <div className="relative">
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
                  className={`w-full px-3 py-2 text-sm bg-surface border rounded-xl text-text focus:outline-none focus:ring-2 focus:ring-brand/20 transition-all ${
                    errors.effectiveFrom ? 'border-danger focus:border-danger' : 'border-border'
                  }`}
                  required
                />
              </div>
              {errors.effectiveFrom && (
                <p className="text-xs text-danger mt-1">{errors.effectiveFrom}</p>
              )}
              <p className="text-[11px] text-text-muted mt-1">
                Orders placed after this timestamp adopt this split.
              </p>
            </div>

            <Textarea
              label="Commercial Rationale / Contract Reference *"
              placeholder="e.g. Contract Amendment Q4 Annexure B; increased driver incentive"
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
              rows={2}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={scheduleMutation.isPending}
              disabled={scheduleMutation.isPending}
            >
              Confirm Rate Schedule
            </Button>
          </div>
        </form>
      ) : (
        /* History View */
        <div className="space-y-3">
          {(!company.commissionHistory || company.commissionHistory.length === 0) && (
            <div className="p-8 text-center text-text-muted text-xs">
              No past rate revisions found for this corporate account.
            </div>
          )}

          {company.commissionHistory && company.commissionHistory.length > 0 && (
            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-page border-b border-border text-text-muted uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Effective Date</th>
                    <th className="px-3 py-2.5">Driver / HireD</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {company.commissionHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-page/50">
                      <td className="px-3 py-2.5 font-mono text-[11px] text-text">
                        {new Date(item.effectiveFrom).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-text">
                        {item.driverSharePct}% / {item.hiredSharePct}%
                      </td>
                      <td className="px-3 py-2.5">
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
                      <td className="px-3 py-2.5 text-text-muted max-w-[180px] truncate">
                        {item.rationale || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end pt-2">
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
      title="Commercial Commission & Payout Split"
      description={`Manage forward rate schedules and contract terms for ${company.name}`}
      className="max-w-2xl"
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
