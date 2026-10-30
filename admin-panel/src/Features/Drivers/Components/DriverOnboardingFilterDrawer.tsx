import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  MapPin,
  FileCheck2,
  Layers,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import {
  STATUS_FILTER_OPTIONS,
  ZONE_FILTER_OPTIONS,
  LIMIT_FILTER_OPTIONS,
} from '../Constants/FilterOptions'

export interface DriverOnboardingFilterValues {
  status: string
  zone: string
  limit?: number
}

export interface DriverOnboardingFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverOnboardingFilterValues
  onApply: (filters: DriverOnboardingFilterValues) => void
  onReset: () => void
}

const DriverOnboardingFilterDrawerContent: React.FC<DriverOnboardingFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  // Local draft state — only committed when admin clicks "Apply Filters"
  const [draftStatus, setDraftStatus] = useState<string>(filters.status || 'ALL')
  const [draftZone, setDraftZone] = useState<string>(filters.zone || 'ALL')
  const [draftLimit, setDraftLimit] = useState<number>(filters.limit || 10)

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

  const hasActiveFilters = draftStatus !== 'ALL' || draftZone !== 'ALL' || draftLimit !== 10

  const handleApply = () => {
    onApply({
      status: draftStatus,
      zone: draftZone,
      limit: draftLimit,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftStatus('ALL')
    setDraftZone('ALL')
    setDraftLimit(10)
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
                <h3 className="text-sm font-bold text-slate-900">Filter Applications</h3>
                <p className="text-[11px] text-slate-500">
                  Select criteria and page size to update queue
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
            {/* 1. Application Status Dropdown */}
            <div className="space-y-2">
              <label
                htmlFor="filter-status-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-[#6F2794]" />
                Application Status
              </label>

              <div className="relative">
                <select
                  id="filter-status-select"
                  aria-label="Application Status"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full h-10.5 px-3.5 pr-8 bg-surface border border-border rounded-xl text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer appearance-none"
                >
                  {STATUS_FILTER_OPTIONS.map((opt) => (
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

              {/* Status helper text based on selection */}
              <p className="text-[11px] text-slate-500">
                {STATUS_FILTER_OPTIONS.find((opt) => opt.value === draftStatus)?.description}
              </p>
            </div>

            {/* 2. Preferred Zone Dropdown */}
            <div className="space-y-2">
              <label
                htmlFor="filter-zone-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-[#6F2794]" />
                Preferred Zone
              </label>

              <div className="relative">
                <select
                  id="filter-zone-select"
                  aria-label="Preferred Zone"
                  value={draftZone}
                  onChange={(e) => setDraftZone(e.target.value)}
                  className="w-full h-10.5 px-3.5 pr-8 bg-surface border border-border rounded-xl text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer appearance-none"
                >
                  {ZONE_FILTER_OPTIONS.map((opt) => (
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

              <p className="text-[11px] text-slate-500">
                {ZONE_FILTER_OPTIONS.find((opt) => opt.value === draftZone)?.description}
              </p>
            </div>

            {/* 3. Applicants Per Page */}
            <div className="space-y-2.5">
              <label
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-[#6F2794]" />
                Applicants Per Page
              </label>

              <div className="grid grid-cols-4 gap-1.5 sm:gap-2" role="group" aria-label="Applicants Per Page">
                {LIMIT_FILTER_OPTIONS.map((val) => {
                  const isSelected = draftLimit === val
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDraftLimit(val)}
                      className={`py-1.5 sm:py-2 px-1 sm:px-3 rounded-lg sm:rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-surface border-border text-text hover:bg-page hover:border-gray-300'
                      }`}
                    >
                      {val}
                    </button>
                  )
                })}
              </div>

              <p className="text-[11px] text-slate-500">
                Number of applicant cards displayed per page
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
              Reset Filters
            </Button>

            <Button
              size="sm"
              onClick={handleApply}
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-xs px-2.5 sm:px-3"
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

export const DriverOnboardingFilterDrawer: React.FC<DriverOnboardingFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <DriverOnboardingFilterDrawerContent
      key={`${props.filters.status}:${props.filters.zone}:${props.filters.limit}`}
      {...props}
    />
  )
}

