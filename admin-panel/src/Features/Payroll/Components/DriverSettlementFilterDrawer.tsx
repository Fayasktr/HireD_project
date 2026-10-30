import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Filter,
  DollarSign,
  Activity,
  Calendar,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { DriverSettlementStatus } from '../Types'

export interface DriverSettlementFilterValues {
  status: 'ALL' | DriverSettlementStatus
  month?: string
  pendingAmountFilter: 'ALL' | 'HAS_PENDING' | 'HIGH_DUE'
  tripsFilter: 'ALL' | 'WITH_TRIPS'
}

export interface DriverSettlementFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: DriverSettlementFilterValues
  onApply: (filters: DriverSettlementFilterValues) => void
  onReset: () => void
}

const STATUS_FILTER_OPTIONS: Array<{ value: 'ALL' | DriverSettlementStatus; label: string }> = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SETTLED', label: 'Settled' },
  { value: 'HELD', label: 'On Hold' },
]

const AMOUNT_OPTIONS = [
  { value: 'ALL', label: 'Any Amount' },
  { value: 'HAS_PENDING', label: 'Pending Dues (> ₹0)' },
  { value: 'HIGH_DUE', label: 'High Priority (≥ ₹5,000)' },
]

const TRIPS_OPTIONS = [
  { value: 'ALL', label: 'Any Trips' },
  { value: 'WITH_TRIPS', label: 'Has Completed Trips (≥ 1)' },
]

const DriverSettlementFilterDrawerContent: React.FC<DriverSettlementFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  const currentMonth = new Date().toISOString().slice(0, 7)
  const [draftStatus, setDraftStatus] = useState<'ALL' | DriverSettlementStatus>(filters.status || 'ALL')
  const [draftMonth, setDraftMonth] = useState<string>(filters.month || '')
  const [monthError, setMonthError] = useState<string | null>(null)
  const [draftPendingAmountFilter, setDraftPendingAmountFilter] = useState<'ALL' | 'HAS_PENDING' | 'HIGH_DUE'>(
    filters.pendingAmountFilter || 'ALL'
  )
  const [draftTripsFilter, setDraftTripsFilter] = useState<'ALL' | 'WITH_TRIPS'>(filters.tripsFilter || 'ALL')
  const monthInputRef = React.useRef<HTMLInputElement>(null)

  const handleOpenMonthPicker = () => {
    try {
      monthInputRef.current?.showPicker?.()
    } catch {
      monthInputRef.current?.focus()
    }
  }

  const handleMonthChange = (val: string) => {
    if (val && val > currentMonth) {
      setMonthError('Please select the current month or an earlier period. Future months cannot be selected.')
      return
    }
    setMonthError(null)
    setDraftMonth(val)
  }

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
    draftStatus !== 'ALL' ||
    Boolean(draftMonth) ||
    draftPendingAmountFilter !== 'ALL' ||
    draftTripsFilter !== 'ALL'

  const handleApply = () => {
    if (draftMonth && draftMonth > currentMonth) {
      setMonthError('Please select the current month or an earlier period. Future months cannot be selected.')
      return
    }
    onApply({
      status: draftStatus,
      month: draftMonth,
      pendingAmountFilter: draftPendingAmountFilter,
      tripsFilter: draftTripsFilter,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftStatus('ALL')
    setDraftMonth('')
    setMonthError(null)
    setDraftPendingAmountFilter('ALL')
    setDraftTripsFilter('ALL')
    onReset()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans" role="dialog" aria-modal="true" data-testid="driver-settlement-filter-drawer">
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
          <div className="p-4 sm:p-5 border-b border-border bg-surface-muted/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Filter Driver Settlements</h3>
                <p className="text-[11px] text-foreground-muted">Filter settlements by month, status, and dues</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
              aria-label="Close filter drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body Form */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
            {/* 1. Settlement Period / Month Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="filter-settlement-month"
                  className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  Settlement Month
                </label>
                {draftMonth && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMonth('')
                      setMonthError(null)
                    }}
                    className="text-[11px] text-primary hover:underline cursor-pointer font-medium"
                  >
                    Clear month
                  </button>
                )}
              </div>

              <div
                className={`relative flex items-center cursor-pointer rounded-xl ${
                  monthError ? 'ring-1 ring-destructive' : ''
                }`}
                onClick={handleOpenMonthPicker}
              >
                <Calendar className="w-4 h-4 text-foreground-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-settlement-month"
                  ref={monthInputRef}
                  type="month"
                  max={currentMonth}
                  value={draftMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.()
                    } catch {
                      // Fallback for browsers / test runners without showPicker
                    }
                  }}
                  className={`w-full bg-surface border ${
                    monthError ? 'border-destructive' : 'border-border'
                  } rounded-xl pl-9 pr-3.5 py-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer transition-all`}
                />
              </div>

              {monthError && (
                <p className="text-[11px] font-medium text-destructive flex items-center gap-1.5 mt-1 animate-in fade-in" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{monthError}</span>
                </p>
              )}
            </div>

            {/* 2. Settlement Status */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-primary" />
                Settlement Status
              </label>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Settlement Status">
                {STATUS_FILTER_OPTIONS.map((opt) => {
                  const isSelected = draftStatus === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftStatus(opt.value)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary shadow-xs'
                          : 'border-border bg-surface text-foreground hover:bg-surface-muted/50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 3. Pending Amount / Dues */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-primary" />
                Pending Balance
              </label>

              <div className="grid grid-cols-1 gap-2" role="group" aria-label="Pending Balance">
                {AMOUNT_OPTIONS.map((opt) => {
                  const isSelected = draftPendingAmountFilter === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftPendingAmountFilter(opt.value as 'ALL' | 'HAS_PENDING' | 'HIGH_DUE')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary shadow-xs'
                          : 'border-border bg-surface text-foreground hover:bg-surface-muted/50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 4. Trips Activity */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-primary" />
                Trip Activity
              </label>

              <div className="grid grid-cols-1 gap-2" role="group" aria-label="Trip Activity">
                {TRIPS_OPTIONS.map((opt) => {
                  const isSelected = draftTripsFilter === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftTripsFilter(opt.value as 'ALL' | 'WITH_TRIPS')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary shadow-xs'
                          : 'border-border bg-surface text-foreground hover:bg-surface-muted/50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-3.5 sm:p-5 border-t border-border bg-surface-muted/40 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetInternal}
              disabled={!hasActiveFilters}
              className="text-xs font-semibold cursor-pointer px-3 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>

            <Button
              size="sm"
              onClick={handleApply}
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-xs px-4"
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

export const DriverSettlementFilterDrawer: React.FC<DriverSettlementFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <DriverSettlementFilterDrawerContent
      key={`${props.filters.status}:${props.filters.month || ''}:${props.filters.pendingAmountFilter}:${props.filters.tripsFilter}`}
      {...props}
    />
  )
}
