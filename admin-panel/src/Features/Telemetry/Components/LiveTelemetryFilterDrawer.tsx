import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Clock,
  Truck,
  MapPin,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { DelayStatusFilter } from '../Types'

export interface LiveTelemetryFilterValues {
  delayStatus: DelayStatusFilter
  vehicleType: string
  district: string
  hasConcern?: boolean | undefined
}

export interface LiveTelemetryFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: LiveTelemetryFilterValues
  onApply: (filters: LiveTelemetryFilterValues) => void
  onReset: () => void
}

const DELAY_OPTIONS: Array<{ id: DelayStatusFilter; label: string; desc: string }> = [
  { id: 'ALL', label: 'All Shipments', desc: 'No delay restriction' },
  { id: 'ON_TIME', label: 'On Time', desc: 'Within expected ETA schedule' },
  { id: 'DELAYED', label: 'Delayed', desc: 'Minor delays under 60 minutes' },
  { id: 'CRITICAL', label: 'Critical Delay', desc: 'Major delay (+60m) requiring intervention' },
]

const VEHICLE_OPTIONS = [
  { value: 'ALL', label: 'All Vehicle Types' },
  { value: 'car', label: 'Car' },
  { value: 'pickup', label: 'Pickup' },
  { value: 'van', label: 'Van' },
  { value: 'traveller', label: 'Traveller' },
]

const LiveTelemetryFilterDrawerContent: React.FC<LiveTelemetryFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  const [draftDelayStatus, setDraftDelayStatus] = useState<DelayStatusFilter>(filters.delayStatus)
  const [draftVehicleType, setDraftVehicleType] = useState<string>(filters.vehicleType)
  const [draftDistrict, setDraftDistrict] = useState<string>(filters.district)
  const [draftHasConcern, setDraftHasConcern] = useState<boolean | undefined>(filters.hasConcern)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const hasActiveFilters =
    draftDelayStatus !== 'ALL' ||
    draftVehicleType !== 'ALL' ||
    Boolean(draftDistrict.trim()) ||
    draftHasConcern !== undefined

  const handleApply = () => {
    onApply({
      delayStatus: draftDelayStatus,
      vehicleType: draftVehicleType,
      district: draftDistrict.trim(),
      hasConcern: draftHasConcern,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftDelayStatus('ALL')
    setDraftVehicleType('ALL')
    setDraftDistrict('')
    setDraftHasConcern(undefined)
    onReset()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden font-sans"
      role="dialog"
      aria-modal="true"
      data-testid="live-telemetry-filter-drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-surface border-l border-border shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-250">
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-border bg-page/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-text">Filter Live Telemetry</h3>
                <p className="text-[11px] text-text-muted">
                  Filter trips by delay status, vehicle type, and region
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
              aria-label="Close filter drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body Form */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
            {/* 1. Delay Severity / Status */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary" />
                Delay Status / Severity
              </label>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Delay Status">
                {DELAY_OPTIONS.map((opt) => {
                  const isSelected = draftDelayStatus === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-label={opt.label}
                      onClick={() => setDraftDelayStatus(opt.id)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer flex flex-col justify-between min-h-[58px] ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary shadow-xs font-semibold'
                          : 'border-border bg-surface text-text hover:bg-page'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-semibold">{opt.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                      </div>
                      <span className="text-[10px] text-text-muted font-normal line-clamp-1">
                        {opt.desc}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. Vehicle Category */}
            <div className="space-y-2">
              <label
                htmlFor="filter-vehicle-type"
                className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5"
              >
                <Truck className="w-3.5 h-3.5 text-primary" />
                Vehicle Category
              </label>

              <div className="relative">
                <select
                  id="filter-vehicle-type"
                  aria-label="Vehicle Category"
                  value={draftVehicleType}
                  onChange={(e) => setDraftVehicleType(e.target.value)}
                  className="w-full bg-surface border border-border rounded-xl px-3 py-2.5 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none"
                >
                  {VEHICLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Quick Vehicle Type Pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {VEHICLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraftVehicleType(opt.value)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer border ${
                      draftVehicleType === opt.value
                        ? 'border-primary bg-primary text-white shadow-2xs font-semibold'
                        : 'border-border bg-page text-text-muted hover:text-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. District / Operating Hub */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="filter-district-input"
                  className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  District / Hub Filter
                </label>
                {draftDistrict && (
                  <button
                    type="button"
                    onClick={() => setDraftDistrict('')}
                    className="text-[11px] text-primary hover:underline cursor-pointer font-medium"
                  >
                    Clear district
                  </button>
                )}
              </div>

              <input
                id="filter-district-input"
                type="text"
                value={draftDistrict}
                onChange={(e) => setDraftDistrict(e.target.value)}
                placeholder="Search district, e.g. Ernakulam, Kozhikode..."
                className="w-full bg-surface border border-border rounded-xl px-3.5 py-2.5 text-xs font-medium text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            {/* 4. Concern Status Filter */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-primary" />
                Driver Concern Status
              </label>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Concern Status">
                <button
                  type="button"
                  onClick={() => setDraftHasConcern(undefined)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                    draftHasConcern === undefined
                      ? 'border-primary bg-primary/10 text-primary shadow-xs'
                      : 'border-border bg-surface text-text hover:bg-page'
                  }`}
                >
                  <span>All Trips</span>
                  {draftHasConcern === undefined && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => setDraftHasConcern(true)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                    draftHasConcern === true
                      ? 'border-rose-500 bg-rose-500/10 text-rose-600 shadow-xs'
                      : 'border-border bg-surface text-text hover:bg-page'
                  }`}
                >
                  <span>Active Concerns Only</span>
                  {draftHasConcern === true && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                </button>
              </div>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-3.5 sm:p-5 border-t border-border bg-page/40 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetInternal}
              disabled={!hasActiveFilters}
              className="text-xs font-semibold cursor-pointer px-3"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Reset All
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleApply}
              className="bg-primary hover:bg-primary/90 text-white text-xs font-semibold cursor-pointer shadow-xs px-4"
            >
              <Check className="w-3.5 h-3.5 mr-1.5" />
              Apply Filters
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export const LiveTelemetryFilterDrawer: React.FC<LiveTelemetryFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <LiveTelemetryFilterDrawerContent
      key={`${props.filters.delayStatus}:${props.filters.vehicleType}:${props.filters.district}:${props.filters.hasConcern}`}
      {...props}
    />
  )
}
