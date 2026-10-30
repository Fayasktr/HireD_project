import React, { useState, useEffect } from 'react'
import {
  X,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Calendar,
  Layers,
  Filter,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { MonthlyPayoutFilterStatus } from '../Types'

export interface MonthlyPayoutFilterValues {
  month: string // YYYY-MM
  status: MonthlyPayoutFilterStatus
  limit: number
}

export interface MonthlyPayoutFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: MonthlyPayoutFilterValues
  onApply: (filters: MonthlyPayoutFilterValues) => void
  onReset: () => void
}

const STATUS_FILTER_OPTIONS: Array<{ value: MonthlyPayoutFilterStatus; label: string }> = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SETTLED', label: 'Settled' },
  { value: 'ON_HOLD', label: 'On Hold' },
]

const LIMIT_OPTIONS = [10, 20, 50, 100]

const MonthlyPayoutFilterDrawerContent: React.FC<MonthlyPayoutFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  const currentMonth = new Date().toISOString().slice(0, 7)
  const [draftMonth, setDraftMonth] = useState<string>(filters.month || currentMonth)
  const [monthError, setMonthError] = useState<string | null>(null)
  const [draftStatus, setDraftStatus] = useState<MonthlyPayoutFilterStatus>(filters.status || 'ALL')
  const [draftLimit, setDraftLimit] = useState<number>(filters.limit || 20)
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
    draftStatus !== 'ALL' || draftMonth !== currentMonth || draftLimit !== 20

  const handleApply = () => {
    if (draftMonth && draftMonth > currentMonth) {
      setMonthError('Please select the current month or an earlier period. Future months cannot be selected.')
      return
    }
    onApply({
      month: draftMonth,
      status: draftStatus,
      limit: draftLimit,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftMonth(currentMonth)
    setMonthError(null)
    setDraftStatus('ALL')
    setDraftLimit(20)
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
        <div className="w-full bg-surface border-l border-border shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-250">
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-border bg-surface-muted/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Filter Driver Payouts</h3>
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
            {/* 1. Period / Month Selector */}
            <div className="space-y-2">
              <label
                htmlFor="filter-month-input"
                className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Payout Period (UTC Month)
              </label>

              <div
                className={`relative flex items-center cursor-pointer rounded-xl ${
                  monthError ? 'ring-1 ring-destructive' : ''
                }`}
                onClick={handleOpenMonthPicker}
              >
                <Calendar className="w-4 h-4 text-foreground-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-month-input"
                  ref={monthInputRef}
                  type="month"
                  max={currentMonth}
                  value={draftMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.()
                    } catch {
                      // Fallback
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

            {/* 2. Payout Lifecycle Status */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-primary" />
                Lifecycle Status
              </label>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Payout Status">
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

            {/* 3. Page Size / Limit */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                Records Per Page
              </label>

              <div className="grid grid-cols-4 gap-2">
                {LIMIT_OPTIONS.map((lim) => {
                  const isSelected = draftLimit === lim
                  return (
                    <button
                      key={lim}
                      type="button"
                      onClick={() => setDraftLimit(lim)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-surface border-border text-foreground hover:bg-surface-muted'
                      }`}
                    >
                      {lim}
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

export const MonthlyPayoutFilterDrawer: React.FC<MonthlyPayoutFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <MonthlyPayoutFilterDrawerContent
      key={`${props.filters.month}:${props.filters.status}:${props.filters.limit}`}
      {...props}
    />
  )
}
