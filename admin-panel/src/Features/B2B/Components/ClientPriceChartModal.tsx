import React, { useState, useEffect } from 'react'
import {
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Info,
  IndianRupee,
} from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Alert } from '@/Components/Ui/Alert'
import { API_ERROR_CODES, HTTP_STATUS, STAFF_ROLES } from '@/Lib/Constants'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import {
  useClientPriceChart,
  useUpsertGlobalClientPriceChart,
  useUpsertCompanyClientPriceChart,
} from '@/Features/B2B/Hooks/UseCompanyQueries'
import { toast } from '@/Store/UseToastStore'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company, ClientPriceChartBand } from '@/Features/B2B/Types'

export interface ClientPriceChartModalProps {
  isOpen: boolean
  onClose: () => void
  company?: Company | null
}

const DEFAULT_BANDS: ClientPriceChartBand[] = [
  { minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 25, baseFare: 250 },
  { minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 20, baseFare: 250 },
]

export const ClientPriceChartModal: React.FC<ClientPriceChartModalProps> = ({
  isOpen,
  onClose,
  company,
}) => {
  const isGlobal = !company
  const { role, isSuperAdmin } = usePermission()
  const isDirectAdmin = isSuperAdmin || role === STAFF_ROLES.ADMIN

  const {
    data: chartData,
    isLoading,
    isError,
    error,
    refetch,
  } = useClientPriceChart(company?.id, { enabled: isOpen })

  const errorRecord = error && typeof error === 'object'
    ? (error as { status?: number; code?: string; statusCode?: number })
    : null
  const is404 =
    errorRecord?.status === HTTP_STATUS.NOT_FOUND ||
    errorRecord?.code === API_ERROR_CODES.NOT_FOUND ||
    errorRecord?.statusCode === HTTP_STATUS.NOT_FOUND

  const upsertGlobalMutation = useUpsertGlobalClientPriceChart()
  const upsertCompanyMutation = useUpsertCompanyClientPriceChart(company?.id || '')

  const isSubmitting = upsertGlobalMutation.isPending || upsertCompanyMutation.isPending

  const [name, setName] = useState('')
  const [bands, setBands] = useState<ClientPriceChartBand[]>(DEFAULT_BANDS)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Initialize form state when chartData arrives
  useEffect(() => {
    if (chartData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(chartData.name || (isGlobal ? 'Global Client Rate Chart' : `${company?.name} Custom Rate Chart`))
      if (Array.isArray(chartData.bands) && chartData.bands.length > 0) {
        setBands(
          chartData.bands.map((b) => ({
            id: b.id,
            minDistanceKm: Number(b.minDistanceKm),
            maxDistanceKm: b.maxDistanceKm !== null && b.maxDistanceKm !== undefined ? Number(b.maxDistanceKm) : null,
            ratePerKm: Number(b.ratePerKm),
            baseFare: Number(b.baseFare),
          }))
        )
      } else {
        setBands(DEFAULT_BANDS)
      }
    } else if (isOpen) {
      setName(isGlobal ? 'Global Client Rate Chart' : `${company?.name} Custom Rate Chart`)
      setBands(DEFAULT_BANDS)
    }
    setValidationError(null)
  }, [chartData, isOpen, isGlobal, company?.name])

  // Half-open continuous range validator
  const validateBands = (): string | null => {
    if (!name.trim()) {
      return 'Rate chart name is required.'
    }

    if (!bands || bands.length === 0) {
      return 'At least one distance band is required.'
    }

    if (bands[0].minDistanceKm !== 0) {
      return 'The first distance band must start at 0 km.'
    }

    for (let i = 0; i < bands.length; i++) {
      const b = bands[i]

      if (b.ratePerKm <= 0) {
        return `Band ${i + 1} (${b.minDistanceKm} km+): Rate per km must be greater than 0.`
      }

      if (b.baseFare < 0) {
        return `Band ${i + 1} (${b.minDistanceKm} km+): Base fare cannot be negative.`
      }

      const isLast = i === bands.length - 1

      if (!isLast) {
        if (b.maxDistanceKm === null || b.maxDistanceKm === undefined) {
          return `Band ${i + 1} must specify an upper distance cutoff. Only the final band may be open-ended.`
        }

        if (b.maxDistanceKm <= b.minDistanceKm) {
          return `Band ${i + 1}: Max distance (${b.maxDistanceKm} km) must be greater than min distance (${b.minDistanceKm} km).`
        }

        const nextBand = bands[i + 1]
        if (nextBand.minDistanceKm !== b.maxDistanceKm) {
          return `Discontinuous bands: Band ${i + 2} starts at ${nextBand.minDistanceKm} km, but Band ${i + 1} ends at ${b.maxDistanceKm} km.`
        }
      } else {
        if (b.maxDistanceKm !== null && b.maxDistanceKm !== undefined && b.maxDistanceKm <= b.minDistanceKm) {
          return `Final Band: Max distance (${b.maxDistanceKm} km) must be greater than min distance (${b.minDistanceKm} km).`
        }
      }
    }

    return null
  }

  const handleBandChange = (
    index: number,
    field: keyof ClientPriceChartBand,
    value: string
  ) => {
    setValidationError(null)
    setBands((prev) => {
      const updated = [...prev]
      const current = { ...updated[index] }

      if (field === 'ratePerKm' || field === 'baseFare') {
        const num = parseFloat(value) || 0
        current[field] = num
      } else if (field === 'maxDistanceKm') {
        if (value.trim() === '' || value.toLowerCase() === 'null') {
          current.maxDistanceKm = null
        } else {
          const num = parseFloat(value) || 0
          current.maxDistanceKm = num
          // Automatically cascade to next band's minDistanceKm if present
          if (index + 1 < updated.length) {
            updated[index + 1] = {
              ...updated[index + 1],
              minDistanceKm: num,
            }
          }
        }
      } else if (field === 'minDistanceKm') {
        const num = parseFloat(value) || 0
        current.minDistanceKm = num
        // Automatically cascade to previous band's maxDistanceKm if present
        if (index > 0) {
          updated[index - 1] = {
            ...updated[index - 1],
            maxDistanceKm: num,
          }
        }
      }

      updated[index] = current
      return updated
    })
  }

  const handleAddBand = () => {
    setValidationError(null)
    setBands((prev) => {
      if (prev.length === 0) {
        return [{ minDistanceKm: 0, maxDistanceKm: null, ratePerKm: 25, baseFare: 250 }]
      }

      const last = { ...prev[prev.length - 1] }
      const newMin = last.maxDistanceKm ?? last.minDistanceKm + 10
      last.maxDistanceKm = newMin

      const newBand: ClientPriceChartBand = {
        minDistanceKm: newMin,
        maxDistanceKm: null,
        ratePerKm: Math.max(15, last.ratePerKm - 2),
        baseFare: last.baseFare,
      }

      const updated = [...prev]
      updated[updated.length - 1] = last
      updated.push(newBand)
      return updated
    })
  }

  const handleRemoveBand = (index: number) => {
    if (bands.length <= 1) {
      setValidationError('At least one distance band must remain.')
      return
    }

    setValidationError(null)
    setBands((prev) => {
      const updated = prev.filter((_, i) => i !== index)
      // Re-anchor first band to 0
      if (updated.length > 0) {
        updated[0] = { ...updated[0], minDistanceKm: 0 }
      }
      // Re-link adjacent boundaries
      for (let i = 0; i < updated.length - 1; i++) {
        if (updated[i].maxDistanceKm === null) {
          updated[i] = { ...updated[i], maxDistanceKm: updated[i].minDistanceKm + 10 }
        }
        updated[i + 1] = { ...updated[i + 1], minDistanceKm: updated[i].maxDistanceKm as number }
      }
      // Ensure last band is open-ended
      const lastIdx = updated.length - 1
      updated[lastIdx] = { ...updated[lastIdx], maxDistanceKm: null }
      return updated
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errorMsg = validateBands()
    if (errorMsg) {
      setValidationError(errorMsg)
      return
    }

    try {
      const payload = {
        name: name.trim(),
        isDefault: isGlobal,
        bands: bands.map((b) => ({
          minDistanceKm: b.minDistanceKm,
          maxDistanceKm: b.maxDistanceKm,
          ratePerKm: b.ratePerKm,
          baseFare: b.baseFare,
        })),
      }

      let res
      if (isGlobal) {
        res = await upsertGlobalMutation.mutateAsync(payload)
      } else {
        res = await upsertCompanyMutation.mutateAsync(payload)
      }

      if (res.isPendingApproval) {
        toast.info(
          res.message || 'Price chart submitted for administrative approval.',
          'Dual-Control Sign-Off'
        )
      } else {
        toast.success(res.message || 'Price chart saved successfully.')
      }

      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save client price chart.')
      setValidationError(msg)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isGlobal ? 'Global Client Price Chart' : `${company?.name || 'Company'} Rate Chart`}
      description={
        isGlobal
          ? 'Configure platform-wide per-kilometre billing distance bands for corporate partners.'
          : 'Configure company-specific per-kilometre billing distance bands that override the global default.'
      }
      className="max-w-2xl"
    >
      {isLoading ? (
        <div className="py-12 text-center space-y-3">
          <div className="inline-block animate-spin w-8 h-8 border-3 border-primary border-t-transparent rounded-full" />
          <p className="text-xs text-text-muted">Loading active price chart configuration...</p>
        </div>
      ) : isError && !is404 ? (
        <div className="space-y-4 py-4">
          <Alert variant="error" title="Unable to load rate chart">
            {getApiErrorMessage(error, 'Failed to load existing price chart from backend.')}
          </Alert>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Dual-Control Governance Notice */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              isDirectAdmin
                ? 'bg-purple-50/60 border-purple-200/80 text-purple-900'
                : 'bg-amber-50/70 border-amber-200/80 text-amber-900'
            }`}
          >
            {isDirectAdmin ? (
              <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-semibold block">
                {isDirectAdmin ? 'Direct Administrative Authority' : 'Maker-Checker Approval Required'}
              </span>
              <p className="mt-0.5 leading-relaxed text-[11px] opacity-90">
                {isDirectAdmin
                  ? 'As an Administrator, changes to this per-km price chart take effect immediately upon saving.'
                  : 'As an Accounts / HR staff member, updating this chart creates a pending review item that must be signed off by an Administrator.'}
              </p>
            </div>
          </div>

          {validationError && (
            <Alert variant="error" title="Validation Error">
              {validationError}
            </Alert>
          )}

          {/* Chart Name */}
          <div>
            <label htmlFor="price-chart-name" className="block text-xs font-semibold text-text mb-1">
              Rate Chart Name <span className="text-rose-500">*</span>
            </label>
            <Input
              id="price-chart-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setValidationError(null)
              }}
              placeholder="e.g., Corporate Standard Per-Km Chart"
              className="text-xs"
              required
            />
          </div>

          {/* Distance Bands Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-primary" />
                  <span>Distance Cutoff Bands (Half-Open)</span>
                </h4>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Bands must be non-overlapping continuous intervals. The last band applies indefinitely.
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddBand}
                className="text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Band
              </Button>
            </div>

            <div className="border border-border rounded-xl overflow-hidden divide-y divide-border bg-surface">
              <div className="grid grid-cols-12 gap-2 p-2.5 bg-page text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <span className="col-span-3">From (Km)</span>
                <span className="col-span-3">To (Km)</span>
                <span className="col-span-3">Base Fare (₹)</span>
                <span className="col-span-2">Rate/Km (₹)</span>
                <span className="col-span-1 text-center">Action</span>
              </div>

              {bands.map((band, idx) => {
                const isLast = idx === bands.length - 1
                return (
                  <div
                    key={`band-${idx}`}
                    className="grid grid-cols-12 gap-2 p-2.5 items-center text-xs hover:bg-page/40 transition-colors"
                  >
                    {/* Min Distance */}
                    <div className="col-span-3">
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={band.minDistanceKm}
                        disabled={idx === 0}
                        onChange={(e) => handleBandChange(idx, 'minDistanceKm', e.target.value)}
                        className={`text-xs ${idx === 0 ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}`}
                      />
                    </div>

                    {/* Max Distance */}
                    <div className="col-span-3">
                      <Input
                        type={isLast ? 'text' : 'number'}
                        min={band.minDistanceKm}
                        step="0.5"
                        value={band.maxDistanceKm ?? (isLast ? 'and above' : '')}
                        disabled={isLast}
                        onChange={(e) => handleBandChange(idx, 'maxDistanceKm', e.target.value)}
                        placeholder={isLast ? 'and above' : 'e.g. 15'}
                        className={`text-xs ${isLast ? 'bg-slate-100 text-slate-500 font-medium' : ''}`}
                      />
                    </div>

                    {/* Base Fare */}
                    <div className="col-span-3">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted text-xs font-semibold">
                          ₹
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={band.baseFare}
                          onChange={(e) => handleBandChange(idx, 'baseFare', e.target.value)}
                          className="pl-6 text-xs font-mono font-medium"
                        />
                      </div>
                    </div>

                    {/* Rate per Km */}
                    <div className="col-span-2">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted text-xs font-semibold">
                          ₹
                        </span>
                        <Input
                          type="number"
                          min="1"
                          step="0.5"
                          value={band.ratePerKm}
                          onChange={(e) => handleBandChange(idx, 'ratePerKm', e.target.value)}
                          className="pl-6 text-xs font-mono font-bold text-primary"
                        />
                      </div>
                    </div>

                    {/* Remove Action */}
                    <div className="col-span-1 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveBand(idx)}
                        disabled={bands.length <= 1}
                        className={`p-1.5 rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ${
                          bands.length <= 1 ? 'opacity-30 cursor-not-allowed' : ''
                        }`}
                        title="Remove Band"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Pricing Estimation Preview Note */}
          <div className="p-3 bg-page/50 rounded-xl border border-border text-[11px] text-text-muted flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
            <span>
              Client billing calculates trip fare as <strong className="text-text">Base Fare + (Odometer Distance × Rate/Km)</strong> matching the appropriate distance band based on verified odometer kilometres.
            </span>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-[130px]">
              {isSubmitting ? 'Saving...' : isDirectAdmin ? 'Save Changes' : 'Submit for Approval'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
