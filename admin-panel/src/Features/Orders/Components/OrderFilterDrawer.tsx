import React, { useState, useEffect } from 'react'
import {
  X,
  Calendar,
  Building2,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Clock,
  Layers,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import type { OrderStatus, OrderFilterValues } from '@/Features/Orders/Types'

export interface OrderFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: OrderFilterValues
  onApply: (filters: OrderFilterValues) => void
  onReset: () => void
}

const STATUS_OPTIONS: { id: 'ALL_TRIAGE' | OrderStatus | ''; label: string; description: string }[] = [
  { id: '', label: 'All Statuses', description: 'Show orders in any stage' },
  { id: 'RECEIVED', label: 'New (Received)', description: 'Pending operations review' },
  { id: 'ACCEPTED', label: 'Confirmed (Accepted)', description: 'Ready for driver assignment' },
  { id: 'ASSIGNED', label: 'Assigned', description: 'Driver assigned, en route' },
  { id: 'REJECTED', label: 'Declined (Rejected)', description: 'Rejected or cancelled by operations' },
  { id: 'CANCELLED', label: 'Cancelled', description: 'Cancelled by customer/client' },
]

const LIMIT_OPTIONS = [10, 20, 50, 100]

function formatDateToString(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const OrderFilterDrawer: React.FC<OrderFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
}) => {
  // Local draft state
  const [dateMode, setDateMode] = useState<'range' | 'single'>(
    filters.date && !filters.fromDate && !filters.toDate ? 'single' : 'range'
  )
  const [date, setDate] = useState<string>(filters.date || '')
  const [fromDate, setFromDate] = useState<string>(filters.fromDate || '')
  const [toDate, setToDate] = useState<string>(filters.toDate || '')
  const [companyId, setCompanyId] = useState<string>(filters.companyId || '')
  const [status, setStatus] = useState<'ALL_TRIAGE' | OrderStatus | ''>(filters.status || '')
  const [limit, setLimit] = useState<number>(filters.limit || 10)

  // Sync draft state with props whenever drawer opens or external filters change
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDateMode(filters.date && !filters.fromDate && !filters.toDate ? 'single' : 'range')
      setDate(filters.date || '')
      setFromDate(filters.fromDate || '')
      setToDate(filters.toDate || '')
      setCompanyId(filters.companyId || '')
      setStatus(filters.status || '')
      setLimit(filters.limit || 10)
    }
  }, [isOpen, filters])

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Fetch corporate companies for the company filter dropdown
  const { data: companiesData, isLoading: isLoadingCompanies } = useCompanies({ limit: 100 })
  const companies = companiesData?.items || []

  if (!isOpen) return null

  // Date range presets
  const applyPreset = (preset: 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth') => {
    const now = new Date()
    setDateMode('range')
    setDate('')

    if (preset === 'today') {
      const todayStr = formatDateToString(now)
      setFromDate(todayStr)
      setToDate(todayStr)
    } else if (preset === 'yesterday') {
      const y = new Date()
      y.setDate(y.getDate() - 1)
      const yStr = formatDateToString(y)
      setFromDate(yStr)
      setToDate(yStr)
    } else if (preset === 'last7') {
      const past = new Date()
      past.setDate(past.getDate() - 6)
      setFromDate(formatDateToString(past))
      setToDate(formatDateToString(now))
    } else if (preset === 'last30') {
      const past = new Date()
      past.setDate(past.getDate() - 29)
      setFromDate(formatDateToString(past))
      setToDate(formatDateToString(now))
    } else if (preset === 'thisMonth') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      setFromDate(formatDateToString(startOfMonth))
      setToDate(formatDateToString(now))
    }
  }

  const handleClearDate = () => {
    setDate('')
    setFromDate('')
    setToDate('')
  }

  const handleResetInternal = () => {
    setDate('')
    setFromDate('')
    setToDate('')
    setCompanyId('')
    setStatus('')
    setLimit(10)
    onReset()
  }

  const handleApplyInternal = () => {
    const applied: OrderFilterValues = {
      limit,
    }

    if (companyId) {
      applied.companyId = companyId
    }

    if (status) {
      applied.status = status
    }

    if (dateMode === 'single') {
      if (date) {
        applied.date = date
      }
    } else {
      if (fromDate) {
        applied.fromDate = fromDate
      }
      if (toDate) {
        applied.toDate = toDate
      }
      // If user selected only a single date or same from/to, also supply date for backend compatibility
      if (fromDate && !toDate) {
        applied.date = fromDate
      } else if (fromDate && toDate && fromDate === toDate) {
        applied.date = fromDate
      }
    }

    onApply(applied)
    onClose()
  }

  const hasSelectedFilters = Boolean(
    date || fromDate || toDate || companyId || status || limit !== 10
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-drawer-title"
      className="fixed inset-0 z-50 overflow-hidden font-sans"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        data-testid="filter-drawer-backdrop"
      />

      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-surface border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-250">
          {/* Header */}
          <div className="p-5 border-b border-border bg-page/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h2 id="filter-drawer-title" className="text-base font-bold text-text">
                  Filter Orders
                </h2>
                <p className="text-xs text-text-muted">
                  Refine orders by date, corporate account, status & limit
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close filter drawer"
              className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: Filter Options */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* 1. Date / Date Range Filter */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-text flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  Date / Date Range
                </label>
                {(date || fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={handleClearDate}
                    className="text-[11px] text-primary hover:underline font-medium cursor-pointer"
                  >
                    Clear Date
                  </button>
                )}
              </div>

              {/* Mode switch: Range vs Single Date */}
              <div className="flex items-center gap-2 bg-page p-1 rounded-xl border border-border text-xs">
                <button
                  type="button"
                  onClick={() => setDateMode('range')}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
                    dateMode === 'range'
                      ? 'bg-surface text-text font-semibold shadow-2xs'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Date Range
                </button>
                <button
                  type="button"
                  onClick={() => setDateMode('single')}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
                    dateMode === 'single'
                      ? 'bg-surface text-text font-semibold shadow-2xs'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Single Date
                </button>
              </div>

              {/* Quick Presets (for Range) */}
              {dateMode === 'range' && (
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    { key: 'today', label: 'Today' },
                    { key: 'yesterday', label: 'Yesterday' },
                    { key: 'last7', label: 'Last 7 Days' },
                    { key: 'last30', label: 'Last 30 Days' },
                    { key: 'thisMonth', label: 'This Month' },
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyPreset(preset.key as 'today' | 'last7' | 'last30' | 'thisMonth')}
                      className="px-2.5 py-1 rounded-lg bg-page hover:bg-gray-200/70 text-text-muted hover:text-text text-[11px] font-medium transition-colors cursor-pointer border border-border/60"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Inputs */}
              {dateMode === 'range' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="filter-from-date" className="block text-[11px] font-medium text-text-muted mb-1">
                      From Date
                    </label>
                    <Input
                      id="filter-from-date"
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="filter-to-date" className="block text-[11px] font-medium text-text-muted mb-1">
                      To Date
                    </label>
                    <Input
                      id="filter-to-date"
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="filter-single-date" className="block text-[11px] font-medium text-text-muted mb-1">
                    Select Date
                  </label>
                  <Input
                    id="filter-single-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="text-xs"
                  />
                </div>
              )}
            </div>

            <hr className="border-border/60" />

            {/* 2. Corporate Company Filter */}
            <div className="space-y-2">
              <label htmlFor="filter-company" className="text-xs font-semibold uppercase tracking-wider text-text flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary" />
                Company
              </label>

              <div className="relative">
                <select
                  id="filter-company"
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full rounded-xl bg-surface border border-border text-text text-xs py-2.5 px-3 appearance-none transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                >
                  <option value="">All Companies</option>
                  {isLoadingCompanies ? (
                    <option disabled value="__loading">Loading companies...</option>
                  ) : (
                    companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name || c.companyName || 'Company'}
                      </option>
                    ))
                  )}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-text-muted">
                  <span className="text-xs">▼</span>
                </div>
              </div>
            </div>

            <hr className="border-border/60" />

            {/* 3. Order Status Filter */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-text flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary" />
                Status
              </label>

              <div className="grid grid-cols-1 gap-1.5">
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = status === opt.id
                  return (
                    <button
                      key={opt.id || 'ALL'}
                      type="button"
                      onClick={() => setStatus(opt.id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-primary/10 border-primary text-primary font-medium'
                          : 'bg-page/40 border-border hover:bg-page hover:border-gray-300 text-text'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[11px] text-text-muted">{opt.description}</div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <hr className="border-border/60" />

            {/* 4. Query Page Limit */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-text flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                Results Limit Per Query
              </label>

              <div className="grid grid-cols-4 gap-2">
                {LIMIT_OPTIONS.map((val) => {
                  const isSelected = limit === val
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setLimit(val)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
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
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-border bg-page/60 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleResetInternal}
              disabled={!hasSelectedFilters}
              className="flex items-center gap-1.5 text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleApplyInternal}
                className="text-xs font-semibold cursor-pointer"
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
