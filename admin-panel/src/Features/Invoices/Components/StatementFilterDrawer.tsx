import React, { useState, useEffect } from 'react'
import {
  X,
  Calendar,
  Building2,
  CircleDot,
  RotateCcw,
  SlidersHorizontal,
  Check,
  Search,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { StatementWorkflowTab, BackendStatementStatus } from '../Types'

export interface StatementFilterValues {
  searchQuery: string
  month: string
  companyId: string
  status: BackendStatementStatus | StatementWorkflowTab | ''
}

export interface StatementFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: StatementFilterValues
  onApply: (filters: StatementFilterValues) => void
  onReset: () => void
  companies?: { id: string; name: string }[]
}

function buildRecentMonthOptions() {
  const options = [{ value: '', label: 'All Months' }]
  const now = new Date()
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    options.push({ value, label })
  }
  return options
}

const MONTH_OPTIONS = buildRecentMonthOptions()

const STATUS_OPTIONS: {
  id: BackendStatementStatus | StatementWorkflowTab | '';
  label: string;
  description: string;
}[] = [
  { id: '', label: 'All Statuses', description: 'Show statements in any lifecycle stage' },
  { id: 'DRAFT', label: 'Pending My Verification', description: 'Generated draft awaiting creator sign-off' },
  { id: 'PENDING_VERIFICATION', label: 'Pending 2nd Verification', description: 'Signed off; awaiting secondary admin audit' },
  { id: 'PUBLISHED', label: 'Approved for Settlement', description: 'Dual-verified and published to partner' },
  { id: 'PAID', label: 'Settled', description: 'Bank payment released with UTR reference' },
  { id: 'REJECTED', label: 'Rejected', description: 'Statements rejected during audit' },
  { id: 'VERIFIED', label: 'Verified (Legacy)', description: 'Historical 2-stage verified records' },
]

const StatementFilterDrawerContent: React.FC<StatementFilterDrawerProps> = ({
  onClose,
  filters,
  onApply,
  onReset,
  companies,
}) => {
  // Local draft state — only applied when user clicks "Apply Filters"
  const [draftSearch, setDraftSearch] = useState(filters.searchQuery || '')
  const [draftMonth, setDraftMonth] = useState(filters.month || '')
  const [draftCompanyId, setDraftCompanyId] = useState(filters.companyId || '')
  const [draftStatus, setDraftStatus] = useState<BackendStatementStatus | StatementWorkflowTab | ''>(
    filters.status || ''
  )

  const availableCompanies = companies || []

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

  const hasSelectedFilters = Boolean(
    draftSearch || draftMonth || draftCompanyId || draftStatus
  )

  const handleApply = () => {
    onApply({
      searchQuery: draftSearch.trim(),
      month: draftMonth,
      companyId: draftCompanyId,
      status: draftStatus,
    })
    onClose()
  }

  const handleResetInternal = () => {
    setDraftSearch('')
    setDraftMonth('')
    setDraftCompanyId('')
    setDraftStatus('')
    onReset()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-white border-l border-slate-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-250">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F3E8FF] border border-[#E9D5FF] flex items-center justify-center text-[#7E22CE]">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Filter Statements</h3>
                <p className="text-[11px] text-slate-500">
                  Select criteria and click Apply to execute query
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
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* 1. Search Query */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-[#6F2794]" />
                Search Keyword
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={draftSearch}
                  onChange={(e) => setDraftSearch(e.target.value)}
                  placeholder="Company name, statement #..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794] transition-all"
                />
                {draftSearch && (
                  <button
                    type="button"
                    onClick={() => setDraftSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search keyword"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* 2. Billing Month */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-drawer-month"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-[#6F2794]" />
                Billing Month
              </label>
              <div className="relative">
                <select
                  id="filter-drawer-month"
                  aria-label="Filter by billing month"
                  value={draftMonth}
                  onChange={(e) => setDraftMonth(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794] cursor-pointer appearance-none"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]">
                  ▼
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* 3. Partner Company */}
            <div className="space-y-1.5">
              <label
                htmlFor="filter-drawer-company"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <Building2 className="w-3.5 h-3.5 text-[#6F2794]" />
                Partner Company
              </label>
              <div className="relative">
                <select
                  id="filter-drawer-company"
                  aria-label="Filter by company"
                  value={draftCompanyId}
                  onChange={(e) => setDraftCompanyId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794] cursor-pointer appearance-none"
                >
                  <option value="">All Partner Companies</option>
                  {availableCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]">
                  ▼
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* 4. Statement Status Option Cards */}
            <div className="space-y-2">
              <label
                htmlFor="filter-drawer-status"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
              >
                <CircleDot className="w-3.5 h-3.5 text-[#6F2794]" />
                Lifecycle Status
              </label>
              <select
                id="filter-drawer-status"
                aria-label="Filter by status"
                value={draftStatus}
                onChange={(e) =>
                  setDraftStatus(e.target.value as BackendStatementStatus | StatementWorkflowTab | '')
                }
                className="sr-only"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id || 'ALL'} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="space-y-2">
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = draftStatus === opt.id
                  return (
                    <button
                      key={opt.id || 'ALL'}
                      type="button"
                      onClick={() => setDraftStatus(opt.id)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#FAF5FF] border-[#6F2794] text-[#6F2794] font-medium shadow-2xs'
                          : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-800'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opt.description}</div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#6F2794] shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Footer Action Bar */}
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
            <Button
              type="button"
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
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApply}
                className="bg-[#6F2794] hover:bg-[#5C1E7D] text-white text-xs font-semibold cursor-pointer shadow-xs"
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

export const StatementFilterDrawer: React.FC<StatementFilterDrawerProps> = (props) => {
  if (!props.isOpen) return null
  return (
    <StatementFilterDrawerContent
      key={`${props.filters.searchQuery}:${props.filters.month}:${props.filters.companyId}:${props.filters.status}`}
      {...props}
    />
  )
}

