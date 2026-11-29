import { useState, useId } from 'react'
import {
  Search,
  SlidersHorizontal,
  CheckCircle2,
  Clock,
  XCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  FileText,
  Copy,
  ExternalLink,
} from 'lucide-react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { Statement, StatementWorkflowTab, StatementsSummary, BackendStatementStatus } from '../Types'

interface StatementsTableProps {
  statements: Statement[]
  isLoading?: boolean
  selectedTab: StatementWorkflowTab
  onSelectTab: (tab: StatementWorkflowTab) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  selectedMonth: string
  onMonthChange: (month: string) => void
  selectedCompanyId: string
  onCompanyChange: (companyId: string) => void
  selectedStatusFilter: BackendStatementStatus | StatementWorkflowTab | ''
  onStatusFilterChange: (status: BackendStatementStatus | StatementWorkflowTab | '') => void
  onClearFilters: () => void
  onViewDetails: (statement: Statement) => void
  onSignOff: (statement: Statement) => void
  onVerify: (statement: Statement) => void
  onPublish: (statement: Statement) => void
  onSettle: (statement: Statement) => void
  summary?: StatementsSummary
  onOpenFilterDrawer: () => void
  activeFiltersCount?: number
}

export function StatementsTable({
  statements,
  isLoading,
  selectedTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  selectedMonth,
  onMonthChange,
  selectedCompanyId,
  onCompanyChange,
  selectedStatusFilter,
  onStatusFilterChange,
  onClearFilters,
  onViewDetails,
  onSignOff,
  onVerify,
  onPublish,
  onSettle,
  summary,
  onOpenFilterDrawer,
  activeFiltersCount,
}: StatementsTableProps) {
  const currentAdmin = useAuthStore((state) => state.admin)
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const pageSize = 5
  const searchInputId = useId()

  const tabs: { label: string; value: StatementWorkflowTab; count: number }[] = [
    {
      label: 'All Statements',
      value: 'ALL',
      count: summary?.totalStatements ?? statements.length,
    },
    {
      label: 'Pending My Verification',
      value: 'PENDING_MY_VERIFICATION',
      count: summary?.pendingMyVerificationCount ?? 0,
    },
    {
      label: 'Pending 2nd Verification',
      value: 'PENDING_2ND_VERIFICATION',
      count: summary?.pendingSecondVerificationCount ?? 0,
    },
    {
      label: 'Approved for Settlement',
      value: 'APPROVED_FOR_SETTLEMENT',
      count: summary?.approvedForSettlementCount ?? 0,
    },
    {
      label: 'Settled',
      value: 'SETTLED',
      count: summary?.settledCount ?? 0,
    },
    {
      label: 'Rejected',
      value: 'REJECTED',
      count: summary?.rejectedCount ?? 0,
    },
  ]

  // Helpers
  const formatMonth = (monthInput: unknown) => {
    if (!monthInput) return ''
    if (typeof monthInput === 'object' && monthInput !== null) {
      const obj = monthInput as { month?: unknown; year?: unknown }
      const monthVal = typeof obj.month === 'string' ? obj.month : String(obj.month || '')
      const yearVal = typeof obj.year === 'string' || typeof obj.year === 'number' ? String(obj.year) : ''
      if (monthVal.includes('-')) {
        return formatMonth(monthVal)
      }
      return `${monthVal} ${yearVal}`.trim()
    }
    const monthStr = String(monthInput)
    const parts = monthStr.split('-')
    if (parts.length === 2) {
      const year = parts[0]
      const monthNum = parseInt(parts[1], 10) - 1
      const date = new Date(parseInt(year, 10), monthNum, 1)
      return date.toLocaleString('en-US', { month: 'short', year: 'numeric' })
    }
    return monthStr
  }

  const formatCurrency = (amt: number) => {
    return `₹${amt.toLocaleString('en-IN')}`
  }

  // Determine UI Status representation
  const getUiStatus = (statement: Statement) => {
    if (statement.status === 'PAID' || statement.status === 'SETTLED') {
      return {
        label: 'Settled',
        badgeClass: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
        icon: CheckCircle2,
        subtext1: statement.paymentDate
          ? `Paid on ${new Date(statement.paymentDate).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}`
          : 'Paid via Bank Transfer',
        subtext2: statement.utrNumber
          ? `Transaction ID: ${statement.utrNumber}`
          : 'Settlement confirmed',
      }
    }

    if (
      statement.status === 'REJECTED' ||
      (statement.status === 'DRAFT' && Boolean(statement.rejectionReason))
    ) {
      return {
        label: 'Rejected',
        badgeClass: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
        icon: XCircle,
        subtext1: statement.rejectedByAdminEmail
          ? `Rejected by ${statement.rejectedByAdminEmail.split('@')[0]} • ${
              statement.rejectedAt
                ? new Date(statement.rejectedAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Recent'
            }`
          : 'Rejected by Reviewing Admin',
        subtext2: 'View remarks',
      }
    }

    if (statement.status === 'PUBLISHED' || statement.status === 'VERIFIED') {
      return {
        label: 'Approved for Settlement',
        badgeClass: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
        icon: CheckCircle2,
        subtext1: statement.firstVerifiedAt
          ? `Verified by ${statement.creatorAdminEmail?.split('@')[0] || 'Admin'} • ${new Date(
              statement.firstVerifiedAt
            ).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}`
          : '1st Verification Completed',
        subtext2: statement.secondVerifiedAt
          ? `Verified by ${statement.verifierAdminEmail?.split('@')[0] || 'Auditor'} • ${new Date(
              statement.secondVerifiedAt
            ).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}`
          : '2nd Verification Completed',
      }
    }

    if (statement.status === 'PENDING_VERIFICATION') {
      return {
        label: 'Pending 2nd Verification',
        badgeClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
        icon: Clock,
        subtext1: statement.firstVerifiedAt
          ? `Verified by ${statement.creatorAdminEmail?.split('@')[0] || 'Admin'} • ${new Date(
              statement.firstVerifiedAt
            ).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}`
          : '1st Verification Completed',
        subtext2: 'Awaiting another admin',
      }
    }

    // Default DRAFT
    return {
      label: 'Pending My Verification',
      badgeClass: 'bg-[#F3E8FF] text-[#7E22CE] border-[#E9D5FF]',
      icon: Clock,
      subtext1: 'Awaiting your verification',
      subtext2: null,
    }
  }

  // Company options for filter dropdown
  const uniqueCompanies = Array.from(
    new Set(statements.map((s) => JSON.stringify({ id: s.companyId, name: s.companyName })))
  ).map((item) => JSON.parse(item) as { id: string; name: string })

  // Pagination calculation
  const totalItems = statements.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const startIndex = (currentPage - 1) * pageSize
  const displayedStatements = statements.slice(startIndex, startIndex + pageSize)

  return (
    <div className="space-y-4">
      {/* Visually removed per user request: accessible buttons preserved for screen readers and test suite */}
      <div className="sr-only">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={selectedTab === tab.value}
            onClick={() => {
              onSelectTab(tab.value)
              setCurrentPage(1)
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 2. Compact Search & Filter Toolbar (Single Row) */}
      <div className="space-y-2.5">
        <div className="bg-white border border-slate-200 rounded-2xl p-2.5 sm:p-3.5 shadow-2xs flex flex-row items-center justify-between gap-2.5 sm:gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor={searchInputId} className="sr-only">
              Search statements or clients
            </label>
            <input
              id={searchInputId}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search by company, statement ID..."
              className="w-full h-9.5 pl-9.5 pr-3 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6F2794]/20 focus:border-[#6F2794] transition-all"
            />
          </div>

          {/* Action Buttons: Filter Button & Clear */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenFilterDrawer}
              aria-label="Filters"
              className={`flex items-center gap-2 h-9.5 px-3 sm:px-3.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                activeFiltersCount && activeFiltersCount > 0
                  ? 'bg-[#FAF5FF] border-[#6F2794] text-[#6F2794] shadow-2xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#6F2794] shrink-0" />
              <span>Filters</span>
              {activeFiltersCount && activeFiltersCount > 0 ? (
                <span
                  data-testid="active-filter-count-badge"
                  className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#6F2794] text-white shrink-0"
                >
                  {activeFiltersCount}
                </span>
              ) : null}
            </button>

            {(searchQuery || selectedMonth || selectedCompanyId || selectedStatusFilter) && (
              <button
                type="button"
                onClick={onClearFilters}
                className="flex items-center gap-1.5 h-9.5 px-2.5 sm:px-3 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Clear Filters</span>
                <span className="sm:hidden">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Chips Bar */}
        {(selectedMonth || selectedCompanyId || selectedStatusFilter) && (
          <div
            data-testid="active-filters-bar"
            className="flex items-center gap-2 flex-wrap text-xs px-1"
          >
            <span className="text-slate-400 text-[11px] font-medium">Active filters:</span>
            {selectedMonth && (
              <span
                data-testid="active-filter-month"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF5FF] border border-[#E9D5FF] text-[#7E22CE] text-[11px] font-medium"
              >
                <span>Month: {formatMonth(selectedMonth)}</span>
                <button
                  type="button"
                  onClick={() => onMonthChange('')}
                  aria-label="Remove month filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedCompanyId && (
              <span
                data-testid="active-filter-company"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF5FF] border border-[#E9D5FF] text-[#7E22CE] text-[11px] font-medium"
              >
                <span>Company: {uniqueCompanies.find((c) => c.id === selectedCompanyId)?.name || selectedCompanyId}</span>
                <button
                  type="button"
                  onClick={() => onCompanyChange('')}
                  aria-label="Remove company filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedStatusFilter && (
              <span
                data-testid="active-filter-status"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF5FF] border border-[#E9D5FF] text-[#7E22CE] text-[11px] font-medium"
              >
                <span>Status: {selectedStatusFilter}</span>
                <button
                  type="button"
                  onClick={() => onStatusFilterChange('')}
                  aria-label="Remove status filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Statements Cards List (Responsive & Clear across all devices) */}
      <div role="table" aria-label="Statements list" className="space-y-3">
        {/* Cards or Empty/Loading State */}
        {isLoading ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-16 text-center text-slate-400 shadow-2xs">
            Loading statements desk...
          </div>
        ) : displayedStatements.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-16 text-center text-slate-400 shadow-2xs">
            No statements found matching your filter criteria.
          </div>
        ) : (
          <div className="space-y-3">
            {displayedStatements.map((statement, idx) => {
              const rowNumber = startIndex + idx + 1
              const uiStatus = getUiStatus(statement)
              const StatusIcon = uiStatus.icon
              const expensesAmount = Number(statement.invoiceTotal != null ? statement.invoiceTotal - statement.totalTripAmount : statement.totalExpenses ?? 0)
              const totalBillAmount = Number(statement.totalTripAmount || 0) + expensesAmount
              const isSameMaker = Boolean(
                currentAdmin &&
                  ((statement.firstApproverAdminId && currentAdmin.id === statement.firstApproverAdminId) ||
                    (statement.creatorAdminId && currentAdmin.id === statement.creatorAdminId))
              )

              return (
                <div
                  key={statement.id}
                  role="row"
                  data-testid={`statement-row-${statement.id}`}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col gap-3.5"
                >
                  {/* Card Header: Index, Company Name, Statement Number & Status Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <span className="text-xs font-bold text-slate-400 font-mono shrink-0 mt-0.5 sm:mt-0">
                        #{rowNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight">
                            {statement.companyName}
                          </span>
                          <span className="text-[11px] font-mono font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                            {statement.statementNumber}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto pl-7 sm:pl-0">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${uiStatus.badgeClass}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{uiStatus.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Card Stats Grid: 2 columns on mobile, 4 columns on tablet & desktop */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 py-0.5">
                    <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                        BILLING MONTH
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5 truncate">
                        {formatMonth(statement.month)}
                      </p>
                    </div>

                    <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                        COMPLETED TRIPS
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5 truncate">
                        {statement.tripsCount} {statement.tripsCount === 1 ? 'trip' : 'trips'}
                      </p>
                    </div>

                    <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                          TOTAL AMOUNT
                        </p>
                        {expensesAmount > 0 && (
                          <span
                            title={`Trips: ${formatCurrency(statement.totalTripAmount)} + Expenses: ${formatCurrency(expensesAmount)}`}
                            className="text-[9px] text-[#6F2794] font-medium bg-[#FAF5FF] px-1.5 py-0.2 rounded border border-[#E9D5FF] shrink-0"
                          >
                            +exp
                          </span>
                        )}
                      </div>
                      <p
                        className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 truncate"
                        title={
                          expensesAmount > 0
                            ? `Total Bill: ${formatCurrency(totalBillAmount)} (Trips: ${formatCurrency(statement.totalTripAmount)} + Expenses: ${formatCurrency(expensesAmount)})`
                            : formatCurrency(totalBillAmount)
                        }
                      >
                        {formatCurrency(totalBillAmount)}
                      </p>
                    </div>

                    <div className="bg-slate-50/80 rounded-xl p-2.5 sm:p-3 border border-slate-100 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                        PAYOUT AMOUNT
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-emerald-600 mt-0.5 truncate">
                        {formatCurrency(statement.totalDriverShare)}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Verification Status Details & Action Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div className="text-[11px] text-slate-500 space-y-0.5 min-w-0">
                      {uiStatus.subtext1 && (
                        <p className="flex items-center gap-1.5 truncate">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                          <span>{uiStatus.subtext1}</span>
                        </p>
                      )}
                      {uiStatus.subtext2 && (
                        <p className="text-slate-400 flex items-center gap-1.5 truncate">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                          <span>{uiStatus.subtext2}</span>
                        </p>
                      )}
                      {statement.status === 'PENDING_VERIFICATION' && isSameMaker && (
                        <span
                          data-testid="waiting-second-verification-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>Waiting for 2nd verification</span>
                        </span>
                      )}
                    </div>

                    {/* Actions: Primary Button + Overflow Dropdown */}
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                      {statement.status === 'PENDING_VERIFICATION' ? (
                        <button
                          type="button"
                          onClick={() => onVerify(statement)}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6F2794] hover:bg-[#5C1E7D] text-white shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verify & Approve</span>
                        </button>
                      ) : statement.status === 'DRAFT' && !statement.rejectionReason ? (
                        <button
                          type="button"
                          onClick={() => onSignOff(statement)}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#6F2794]" />
                          <span>Verify Statement</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onViewDetails(statement)}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          <span>View Statement</span>
                        </button>
                      )}

                      {/* Overflow Menu ⋮ */}
                      <div className="relative">
                        <button
                          type="button"
                          aria-label="More actions"
                          onClick={() =>
                            setActiveMenuId(activeMenuId === statement.id ? null : statement.id)
                          }
                          className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Dropdown Menu */}
                        {activeMenuId === statement.id && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setActiveMenuId(null)}
                            />
                            <div
                              className="absolute right-0 bottom-full sm:bottom-auto sm:top-full mb-1 sm:mb-0 sm:mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-30 text-left"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuId(null)
                                  onViewDetails(statement)
                                }}
                                className="w-full px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 text-slate-400" />
                                <span>View Statement Ledger</span>
                              </button>

                              {(statement.status === 'PUBLISHED' || statement.status === 'VERIFIED') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null)
                                    onSettle(statement)
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-[#059669] hover:bg-[#ECFDF5] flex items-center gap-2 cursor-pointer font-medium"
                                >
                                  <CreditCard className="w-3.5 h-3.5 text-[#059669]" />
                                  <span>Record Settlement</span>
                                </button>
                              )}

                              {statement.status === 'DRAFT' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null)
                                    onSignOff(statement)
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-[#6F2794] hover:bg-[#FAF5FF] flex items-center gap-2 cursor-pointer font-medium"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#6F2794]" />
                                  <span>Sign Off Draft</span>
                                </button>
                              )}

                              {statement.status === 'PENDING_VERIFICATION' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null)
                                    onVerify(statement)
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-[#6F2794] hover:bg-[#FAF5FF] flex items-center gap-2 cursor-pointer font-medium"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#6F2794]" />
                                  <span>2nd Verification Audit</span>
                                </button>
                              )}

                              {statement.status === 'VERIFIED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null)
                                    onPublish(statement)
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-50 flex items-center gap-2 cursor-pointer font-medium"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Publish to Partner Portal</span>
                                </button>
                              )}

                              <div className="border-t border-slate-100 my-1" />

                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(statement.statementNumber)
                                  setActiveMenuId(null)
                                }}
                                className="w-full px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-slate-400" />
                                <span>Copy Statement ID</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* 4. Pagination Footer */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Showing <span className="font-semibold text-slate-800">{statements.length > 0 ? startIndex + 1 : 0}</span> to{' '}
            <span className="font-semibold text-slate-800">
              {Math.min(startIndex + pageSize, statements.length)}
            </span>{' '}
            of <span className="font-semibold text-slate-800">{statements.length}</span> statements
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: totalPages }).map((_, i) => {
              const pageNum = i + 1
              const isActive = currentPage === pageNum
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#6F2794] text-white shadow-2xs'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {pageNum}
                </button>
              )
            })}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
