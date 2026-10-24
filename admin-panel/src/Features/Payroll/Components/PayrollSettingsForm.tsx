import { useState } from 'react'
import { Button, Input, Textarea } from '@/Components/Ui'
import { Settings, ShieldAlert, CheckCircle2 } from 'lucide-react'
import type { PayrollConfig, UpdatePayrollConfigPayload, SettlementFrequency } from '../Types'

interface PayrollSettingsFormProps {
  config?: PayrollConfig
  isLoading?: boolean
  onSave: (payload: UpdatePayrollConfigPayload) => Promise<void>
  isSaving?: boolean
}

export function PayrollSettingsForm({
  config,
  isLoading,
  onSave,
  isSaving = false,
}: PayrollSettingsFormProps) {
  const [prevConfig, setPrevConfig] = useState(config)
  const [driverSplit, setDriverSplit] = useState<number>(config?.defaultDriverSplitPercent ?? 80)
  const [companySplit, setCompanySplit] = useState<number>(config?.defaultCompanySplitPercent ?? 20)
  const [minFare, setMinFare] = useState<number>(config?.minimumTripFare ?? 250)
  const [minThreshold, setMinThreshold] = useState<number>(config?.minimumPayoutThreshold ?? 1000)
  const [frequency, setFrequency] = useState<SettlementFrequency>(config?.settlementFrequency ?? 'WEEKLY')
  const [auditReason, setAuditReason] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  if (config !== prevConfig) {
    setPrevConfig(config)
    if (config) {
      setDriverSplit(config.defaultDriverSplitPercent)
      setCompanySplit(config.defaultCompanySplitPercent)
      setMinFare(config.minimumTripFare)
      setMinThreshold(config.minimumPayoutThreshold)
      setFrequency(config.settlementFrequency)
    }
  }

  const handleDriverSplitChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)))
    setDriverSplit(clamped)
    setCompanySplit(100 - clamped)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (auditReason.trim().length < 10) return

    await onSave({
      defaultDriverSplitPercent: driverSplit,
      defaultCompanySplitPercent: companySplit,
      minimumTripFare: minFare,
      minimumPayoutThreshold: minThreshold,
      settlementFrequency: frequency,
      auditReason: auditReason.trim(),
    })

    setSuccessMessage('Payroll settings updated successfully.')
    setAuditReason('')
    setTimeout(() => setSuccessMessage(''), 4000)
  }

  if (isLoading) {
    return <div className="p-8 text-center text-foreground-muted">Loading payroll configuration...</div>
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Notice Card */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-sm">
          <span className="font-semibold text-foreground">Important Commercial Governance Rule:</span>{' '}
          <span className="text-foreground-muted">
            Global split rates apply strictly to newly created orders. Historical completed trips, locked orders,
            and frozen payroll batches retain their frozen rates permanently. Modifying rules requires a mandatory
            audit justification (minimum 10 characters).
          </span>
        </div>
      </div>

      {successMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-surface border border-border rounded-xl p-6 shadow-sm space-y-6">
        <div className="border-b border-border pb-4">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Settings className="w-4 h-4 text-primary" />
            <span>Commercial Split Rates & Financial Floors</span>
          </h2>
          <p className="text-xs text-foreground-muted mt-1">
            Configure system-wide defaults for driver payouts, trip fare floors, and wallet thresholds.
          </p>
        </div>

        {/* Split Slider & Inputs */}
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-foreground">
            Platform Default Revenue Split Ratio
          </label>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label htmlFor="driver-split-range" className="text-xs text-foreground-muted block mb-1">
                Driver Payout Share ({driverSplit}%)
              </label>
              <input
                id="driver-split-range"
                type="range"
                min="50"
                max="95"
                step="1"
                value={driverSplit}
                onChange={(e) => handleDriverSplitChange(Number(e.target.value))}
                className="w-full accent-primary h-2 bg-surface-muted rounded-lg cursor-pointer"
              />
            </div>
            <div className="w-28">
              <Input
                label="Driver %"
                type="number"
                min={0}
                max={100}
                value={driverSplit}
                onChange={(e) => handleDriverSplitChange(Number(e.target.value))}
              />
            </div>
            <div className="w-28">
              <Input
                label="Company %"
                type="number"
                value={companySplit}
                disabled
              />
            </div>
          </div>
          <div className="text-xs text-foreground-muted font-mono bg-surface-muted p-2 rounded-lg">
            Ratio breakdown: ₹{driverSplit}.00 to Driver Wallet / ₹{companySplit}.00 to HireD Platform per ₹100.00 trip revenue.
          </div>
        </div>

        {/* Fare Floor & Payout Threshold */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Input
              label="Minimum Trip Fare Floor (₹)"
              type="number"
              min={100}
              step={10}
              value={minFare}
              onChange={(e) => setMinFare(Number(e.target.value))}
              helperText="Lowest permissible commercial trip fare across all vehicle types."
            />
          </div>
          <div>
            <Input
              label="Driver Payout Threshold (₹)"
              type="number"
              min={500}
              step={100}
              value={minThreshold}
              onChange={(e) => setMinThreshold(Number(e.target.value))}
              helperText="Minimum accumulated wallet balance required for batch disbursement."
            />
          </div>
        </div>

        {/* Settlement Schedule Frequency */}
        <div>
          <label className="block text-xs font-semibold text-foreground-muted uppercase tracking-wider mb-2">
            Disbursement Cycle Schedule
          </label>
          <div className="grid grid-cols-3 gap-3">
            {(['WEEKLY', 'BIWEEKLY', 'MONTHLY'] as const).map((freq) => (
              <button
                key={freq}
                type="button"
                onClick={() => setFrequency(freq)}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all text-center ${
                  frequency === freq
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-surface hover:bg-surface-muted text-foreground'
                }`}
              >
                {freq}
              </button>
            ))}
          </div>
        </div>

        {/* Mandatory Audit Reason */}
        <div className="pt-2">
          <Textarea
            label="Mandatory Audit Justification (Min 10 characters)"
            placeholder="Explain why split rates or thresholds are being adjusted (e.g. Q4 festive incentive or fuel hike adjustment)..."
            value={auditReason}
            onChange={(e) => setAuditReason(e.target.value)}
            required
            rows={3}
          />
          {auditReason.length > 0 && auditReason.length < 10 && (
            <p className="text-xs text-rose-500 mt-1">Audit reason must be at least 10 characters.</p>
          )}
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Button
            type="submit"
            variant="primary"
            disabled={auditReason.trim().length < 10 || isSaving}
            className="flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSaving ? 'Saving Settings...' : 'Save Payroll Settings'}</span>
          </Button>
        </div>
      </form>
    </div>
  )
}
