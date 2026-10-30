import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Calendar,
  Car,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { STATUS_OPTIONS, VEHICLE_OPTIONS } from '../Constants/FilterOptions'

export interface DriverDirectoryFilterValues {
  status: string
  vehicleType: string
  availableDate: string
}

export interface DriverDirectoryFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverDirectoryFilterValues
  onApply: (filters: DriverDirectoryFilterValues) => void
  onReset: () => void
}

const DriverDirectoryFilterDrawerContent: React.FC<DriverDirectoryFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  // Local draft state
  const [draftStatus, setDraftStatus] = useState<string>(filters.status || 'ALL')
  const [draftVehicleType, setDraftVehicleType] = useState<string>(filters.vehicleType || 'ALL')
  const [draftAvailableDate, setDraftAvailableDate] = useState<string>(filters.availableDate || '')

  // Escape key handler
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
    draftStatus !== 'ALL' || draftVehicleType !== 'ALL' || Boolean(draftAvailableDate)

  const handleApply = () => {
    onApply({
      status: draftStatus,
      vehicleType: draftVehicleType,
      availableDate: draftAvailableDate,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftStatus('ALL')
    setDraftVehicleType('ALL')
    setDraftAvailableDate('')
    onReset()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-white border-l border-slate-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-250">
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F3E8FF] border border-[#E9D5FF] flex items-center justify-center text-[#7E22CE]">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Filter Fleet</h3>
                <p className="text-[11px] text-slate-500">
                  Filter drivers by status, vehicle type, and date
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close filter drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body Form */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
            {/* 1. Driver Fleet Status */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                Fleet Status
              </label>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2" role="group" aria-label="Fleet Status">
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = draftStatus === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftStatus(opt.value)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-surface border-border text-text hover:bg-page hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              <p className="text-[11px] text-slate-500">
                {STATUS_OPTIONS.find((opt) => opt.value === draftStatus)?.description}
              </p>
            </div>

            {/* 2. Vehicle Type */}
            <div className="space-y-2">
              <label
                htmlFor="filter-vehicle-type-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Car className="w-3.5 h-3.5 text-primary" />
                Vehicle Type
              </label>

              <div className="relative">
                <select
                  id="filter-vehicle-type-select"
                  aria-label="Vehicle Type"
                  value={draftVehicleType}
                  onChange={(e) => setDraftVehicleType(e.target.value)}
                  className="w-full h-10.5 px-3.5 pr-8 bg-surface border border-border rounded-xl text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer appearance-none"
                >
                  {VEHICLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* 3. Availability Date */}
            <div className="space-y-2">
              <label
                htmlFor="filter-available-date-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Available on Date
              </label>

              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-available-date-input"
                  type="date"
                  value={draftAvailableDate}
                  onChange={(e) => setDraftAvailableDate(e.target.value)}
                  aria-label="Filter by available date"
                  title="Select date to see available drivers"
                  className="w-full bg-surface border border-border rounded-xl pl-9 pr-9 py-2.5 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                />
                {draftAvailableDate && (
                  <button
                    type="button"
                    onClick={() => setDraftAvailableDate('')}
                    title="Clear date"
                    aria-label="Clear date filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-500">
                Filters for drivers on duty without trip assignments on this date
              </p>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-3.5 sm:p-5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetInternal}
              disabled={!hasActiveFilters}
              className="text-xs font-semibold cursor-pointer px-2 sm:px-3"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>

            <Button
              size="sm"
              onClick={handleApply}
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-xs px-3 sm:px-4"
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              Apply Filters
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export const DriverDirectoryFilterDrawer: React.FC<DriverDirectoryFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <DriverDirectoryFilterDrawerContent
      key={`${props.filters.status}:${props.filters.vehicleType}:${props.filters.availableDate}`}
      {...props}
    />
  )
}

