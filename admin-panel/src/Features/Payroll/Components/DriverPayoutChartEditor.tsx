import React, { useState } from 'react'
import { STAFF_ROLES } from '@/Lib/Constants'
import {
  useDriverPayoutChart,
  useUpdateDriverPayoutChart,
} from '../Hooks/UsePayrollQueries'
import { validateDistanceBands } from '../Utils/DistanceBandValidation'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { toast } from '@/Store/UseToastStore'
import { Button, Input, Alert } from '@/Components/Ui'
import {
  Route,
  Plus,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Sun,
  Moon,
  Info,
  CheckCircle2,
} from 'lucide-react'
import type { DistanceBand } from '../Types'

const INITIAL_BANDS: DistanceBand[] = [
  { minDistanceKm: 0, maxDistanceKm: 10, standardRate: NaN, afterEightRate: NaN },
  { minDistanceKm: 10, maxDistanceKm: 15, standardRate: NaN, afterEightRate: NaN },
  { minDistanceKm: 15, maxDistanceKm: null, standardRate: NaN, afterEightRate: NaN },
]

interface DriverPayoutChartEditorProps {
  className?: string
}

export const DriverPayoutChartEditor: React.FC<DriverPayoutChartEditorProps> = ({
  className = '',
}) => {
  const { data: chartData, isLoading, isError, refetch } = useDriverPayoutChart()
  const updateChartMutation = useUpdateDriverPayoutChart()
  const currentAdmin = useAuthStore((s) => s.admin)

  const readOnly = currentAdmin?.role === STAFF_ROLES.LEAD_HEAD

  // Direct edit vs maker-checker approval based on role (PRD FR-103)
  const isDirectApprover =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === STAFF_ROLES.SUPER_ADMIN ||
    currentAdmin?.role === STAFF_ROLES.ADMIN

  const [chartName, setChartName] = useState('Standard Driver Per-Km Chart')
  const [bands, setBands] = useState<DistanceBand[]>(INITIAL_BANDS)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Sync loaded chart data using React state adjustment pattern
  const [prevChartData, setPrevChartData] = useState(chartData)
  if (chartData !== prevChartData) {
    setPrevChartData(chartData)
    if (chartData) {
      if (chartData.name) {
        setChartName(chartData.name)
      }
      if (Array.isArray(chartData.bands) && chartData.bands.length > 0) {
        setBands(
          chartData.bands.map((b) => ({
            id: b.id,
            minDistanceKm: Number(b.minDistanceKm ?? 0),
            maxDistanceKm: b.maxDistanceKm !== null ? Number(b.maxDistanceKm) : null,
            standardRate: Number(b.standardRate ?? 0),
            afterEightRate: Number(b.afterEightRate ?? 0),
          }))
        )
      }
    }
  }

  // Handle band edits
  const handleUpdateBand = (
    index: number,
    field: keyof DistanceBand,
    value: number | null
  ) => {
    setBands((prevBands) => {
      const next = prevBands.map((b, i) => {
        if (i !== index) return b
        return { ...b, [field]: value }
      })

      // If maxDistanceKm of band i changed and band i+1 exists, auto-sync band i+1 minDistanceKm
      if (field === 'maxDistanceKm' && typeof value === 'number' && next[index + 1]) {
        next[index + 1] = {
          ...next[index + 1],
          minDistanceKm: value,
        }
      }

      return next
    })
    setValidationError(null)
  }

  // Toggle open-ended for the last band
  const handleToggleOpenEnded = (index: number) => {
    setBands((prevBands) => {
      return prevBands.map((b, i) => {
        if (i !== index) return b
        const isCurrentlyOpen = b.maxDistanceKm === null
        return {
          ...b,
          maxDistanceKm: isCurrentlyOpen ? b.minDistanceKm + 10 : null,
        }
      })
    })
    setValidationError(null)
  }

  // Add a new band
  const handleAddBand = () => {
    setBands((prevBands) => {
      const lastBand = prevBands[prevBands.length - 1]

      if (!lastBand) {
        return [{ minDistanceKm: 0, maxDistanceKm: null, standardRate: NaN, afterEightRate: NaN }]
      }

      // If last band is open-ended, close it and add new open-ended band
      if (lastBand.maxDistanceKm === null) {
        const closedMax = lastBand.minDistanceKm + 10
        const updatedLastBand: DistanceBand = {
          ...lastBand,
          maxDistanceKm: closedMax,
        }
        const newBand: DistanceBand = {
          minDistanceKm: closedMax,
          maxDistanceKm: null,
          standardRate: NaN,
          afterEightRate: NaN,
        }
        return [...prevBands.slice(0, -1), updatedLastBand, newBand]
      }

      // If last band is closed, start new band from lastBand.maxDistanceKm
      const newBand: DistanceBand = {
        minDistanceKm: lastBand.maxDistanceKm,
        maxDistanceKm: null,
        standardRate: NaN,
        afterEightRate: NaN,
      }
      return [...prevBands, newBand]
    })
    setValidationError(null)
  }

  // Remove a band
  const handleRemoveBand = (index: number) => {
    if (bands.length <= 1) {
      toast.warning('A minimum of one distance band is required.')
      return
    }

    setBands((prevBands) => {
      const next = prevBands.filter((_, i) => i !== index)
      // Repair continuity
      for (let i = 0; i < next.length; i++) {
        if (i === 0) {
          next[0] = { ...next[0], minDistanceKm: 0 }
        } else {
          const prev = next[i - 1]
          if (prev.maxDistanceKm !== null) {
            next[i] = { ...next[i], minDistanceKm: prev.maxDistanceKm }
          }
        }
      }
      return next
    })
    setValidationError(null)
  }

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setValidationError(null)
    setSuccessMessage(null)

    const validation = validateDistanceBands(bands)
    if (!validation.isValid) {
      setValidationError(validation.error || 'Invalid distance band configuration.')
      toast.error(validation.error || 'Invalid distance band configuration.')
      return
    }

    try {
      const payload = {
        name: chartName.trim() || 'Standard Driver Per-Km Chart',
        bands: bands.map((b) => ({
          minDistanceKm: b.minDistanceKm,
          maxDistanceKm: b.maxDistanceKm,
          standardRate: b.standardRate,
          afterEightRate: b.afterEightRate,
        })),
      }

      const res = await updateChartMutation.mutateAsync(payload)

      if (res.isPendingApproval || !isDirectApprover) {
        toast.info('Submitted for Admin approval')
        setSuccessMessage('Rate chart modification submitted for Admin maker-checker approval.')
      } else {
        toast.success('Driver payout chart updated successfully')
        setSuccessMessage('Driver payout rate chart updated and active across operational dispatch.')
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update driver payout chart.'
      setValidationError(errorMsg)
      toast.error(errorMsg)
    }
  }

  if (isLoading) {
    return (
      <div className="p-8 text-center text-foreground-muted bg-surface rounded-xl border border-border">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-medium">Loading active driver payout distance chart...</p>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
        <h3 className="text-sm font-bold text-rose-900">Failed to load Driver Payout Chart</h3>
        <p className="text-xs text-rose-700">Unable to reach the rate chart service.</p>
        <Button variant="secondary" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  if (chartData === null && readOnly) {
    return <Alert variant="info">No active driver payout chart has been configured.</Alert>
  }

  return (
    <form onSubmit={handleSave} noValidate>
      <fieldset disabled={readOnly} className={`space-y-6 ${className}`}>
      {chartData === null && (
        <Alert variant="info">No active driver payout chart. Enter the rates for each distance band to set up the first chart.</Alert>
      )}
      {/* Role Notice Banner */}
      {readOnly ? null : isDirectApprover ? (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-emerald-900 block mb-0.5">
              Direct Execution Privileges ({currentAdmin?.role || 'Admin'})
            </span>
            <span className="text-emerald-800">
              As an authorized Admin / Super Admin, updates to distance bands and rates will take effect
              immediately across all active trips and dispatch calculations.
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-amber-900 block mb-0.5">
              Maker-Checker Approval Required ({currentAdmin?.role || 'Staff'})
            </span>
            <span className="text-amber-800">
              As an HR / Accounts administrator, submitting modifications will create a pending approval
              request. Rates will not change until verified by an independent Admin (FR-103).
            </span>
          </div>
        </div>
      )}

      {/* Success Notification */}
      {successMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 px-4 py-3 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Validation Error Banner */}
      {validationError && (
        <Alert variant="error" className="text-xs">
          {validationError}
        </Alert>
      )}

      {/* Main Configuration Card */}
      <div className="bg-surface border border-border rounded-xl p-6 shadow-sm space-y-6">
        {/* Header */}
        <div className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Route className="w-4 h-4 text-primary" />
              <span>Driver Per-Km Payout Chart (Phase 2 Model)</span>
            </h2>
            <p className="text-xs text-foreground-muted mt-1">
              Defines distance bands and Standard vs. After-8-PM payout rates for Commission & Salaried trips (FR-507–FR-510).
            </p>
          </div>

          <div className="w-full sm:w-72">
            <Input
              label="Chart Profile Name"
              value={chartName}
              onChange={(e) => setChartName(e.target.value)}
              placeholder="e.g. Standard Driver Per-Km Chart"
              required
            />
          </div>
        </div>

        {/* Operating Window Explainer */}
        <div className="p-3 bg-blue-50/60 border border-blue-200/80 rounded-xl text-xs flex items-start gap-2.5 text-blue-900">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold block">Time-of-Day Payout Rule (FR-509):</span>
            <span className="text-blue-800">
              Trip start time determines the applicable payout rate. The After-8-PM window applies to trips starting between 8:00 PM and 6:00 AM local time.
            </span>
          </div>
        </div>

        {/* Distance Bands Table / Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
              Distance Bands & Rate Matrix ({bands.length} Bands Configured)
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddBand}
              className="text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-primary" />
              <span>Add Band</span>
            </Button>
          </div>

          <div className="space-y-3">
            {bands.map((band, idx) => {
              const isFirst = idx === 0
              const isOpenEnded = band.maxDistanceKm === null
              const bandLabel = isOpenEnded
                ? `${band.minDistanceKm} km and above`
                : `${band.minDistanceKm} – ${band.maxDistanceKm} km`

              return (
                <div
                  key={band.id || `band-${idx}`}
                  className="p-4 bg-page rounded-xl border border-border hover:border-primary/40 transition-colors space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center font-mono">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-foreground">
                        Distance Band: {bandLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-xs text-foreground-muted cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isOpenEnded}
                          onChange={() => handleToggleOpenEnded(idx)}
                          className="rounded border-border accent-primary cursor-pointer"
                        />
                        <span>Open-ended (and above)</span>
                      </label>

                      {bands.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBand(idx)}
                          className="p-1.5 text-foreground-muted hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove distance band"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {/* Min Distance */}
                    <div>
                      <Input
                        label="Min Distance (km)"
                        type="number"
                        min={0}
                        step={0.5}
                        value={band.minDistanceKm}
                        disabled={isFirst}
                        onChange={(e) =>
                          handleUpdateBand(idx, 'minDistanceKm', Number(e.target.value))
                        }
                        helperText={isFirst ? 'Starts at 0 km' : undefined}
                        required
                      />
                    </div>

                    {/* Max Distance */}
                    <div>
                      <Input
                        label="Max Distance (km)"
                        type={isOpenEnded ? 'text' : 'number'}
                        min={band.minDistanceKm + 0.1}
                        step={0.5}
                        value={isOpenEnded ? 'Open-ended (∞)' : (band.maxDistanceKm ?? '')}
                        disabled={isOpenEnded}
                        onChange={(e) =>
                          handleUpdateBand(
                            idx,
                            'maxDistanceKm',
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        helperText={isOpenEnded ? 'Applies to any distance above min' : undefined}
                        required={!isOpenEnded}
                      />
                    </div>

                    {/* Standard Rate */}
                    <div>
                      <Input
                        label="Standard Rate (₹)"
                        leftIcon={<Sun className="w-3.5 h-3.5 text-amber-500" />}
                        type="number"
                        min={0}
                        step={10}
                        value={Number.isNaN(band.standardRate) ? '' : band.standardRate}
                        onChange={(e) =>
                          handleUpdateBand(idx, 'standardRate', e.target.valueAsNumber)
                        }
                        helperText="6:00 AM – 8:00 PM"
                        required
                      />
                    </div>

                    {/* After 8 PM Rate */}
                    <div>
                      <Input
                        label="After 8 PM Rate (₹)"
                        leftIcon={<Moon className="w-3.5 h-3.5 text-indigo-500" />}
                        type="number"
                        min={0}
                        step={10}
                        value={Number.isNaN(band.afterEightRate) ? '' : band.afterEightRate}
                        onChange={(e) =>
                          handleUpdateBand(idx, 'afterEightRate', e.target.valueAsNumber)
                        }
                        helperText="8:00 PM – 6:00 AM"
                        required
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <div className="text-xs text-foreground-muted flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Changes affect new trips calculated on completion.</span>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={updateChartMutation.isPending}
            className="flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {updateChartMutation.isPending
                ? 'Submitting...'
                : isDirectApprover
                ? 'Save Driver Payout Chart'
                : 'Submit for Admin Approval'}
            </span>
          </Button>
        </div>
      </div>
      </fieldset>
    </form>
  )
}
