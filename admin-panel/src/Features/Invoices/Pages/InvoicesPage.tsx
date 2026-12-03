import { useState, useMemo } from 'react'
import { Plus, RefreshCw, Download, FileSpreadsheet, FileText, Package } from 'lucide-react'
import { StatementMetricsCards } from '../Components/StatementMetricsCards'
import { StatementsTable } from '../Components/StatementsTable'
import { B2BCompletedTripsPanel } from '../Components/B2BCompletedTripsPanel'
import { B2CTripsBillingPanel } from '../Components/B2CTripsBillingPanel'
import { B2CPackagesModal } from '@/Features/Trips/Components/B2CPackagesModal'
import { GenerateStatementModal } from '../Components/GenerateStatementModal'
import { StatementDetailDrawer } from '../Components/StatementDetailDrawer'
import { StatementFilterDrawer, type StatementFilterValues } from '../Components/StatementFilterDrawer'
import { SignOffStatementModal } from '../Components/SignOffStatementModal'
import { VerifyStatementModal } from '../Components/VerifyStatementModal'
import { PublishStatementModal } from '../Components/PublishStatementModal'
import { SettleBankPaymentModal } from '../Components/SettleBankPaymentModal'
import { useStatement, useStatements } from '../Hooks/UseStatementQueries'
import { calculateSummary } from '../Api/StatementApi'
import { exportInvoicesToCsv, exportInvoicesToExcel } from '../Utils/InvoicesExport'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import type { Statement, StatementWorkflowTab } from '../Types'

export function InvoicesPage() {
  const [billingMode, setBillingMode] = useState<'B2B' | 'B2B_TRIPS' | 'B2C'>('B2B')
  const [isB2CPackagesOpen, setIsB2CPackagesOpen] = useState(false)
  const [selectedTab, setSelectedTab] = useState<StatementWorkflowTab>('ALL')
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false)
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false)

  // Applied query filters that drive the useStatements API call
  const [appliedFilters, setAppliedFilters] = useState<StatementFilterValues>({
    searchQuery: '',
    month: '',
    companyId: '',
    status: '',
  })

  // Modals state
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false)
  const [inspectingStatement, setInspectingStatement] = useState<Statement | null>(null)
  const [signingOffStatement, setSigningOffStatement] = useState<Statement | null>(null)
  const [verifyingStatement, setVerifyingStatement] = useState<Statement | null>(null)
  const [publishingStatement, setPublishingStatement] = useState<Statement | null>(null)
  const [settlingStatement, setSettlingStatement] = useState<Statement | null>(null)

  // Determine query parameters based on tab vs status filter
  const effectiveStatus = (appliedFilters.status || (selectedTab !== 'ALL' ? selectedTab : undefined)) as StatementWorkflowTab | undefined

  // Single unified API call to statements with query params
  const { data: statementsData, isLoading, isError, refetch } = useStatements({
    status: effectiveStatus,
    search: appliedFilters.searchQuery || undefined,
    month: appliedFilters.month || undefined,
    companyId: appliedFilters.companyId || undefined,
    limit: 100,
  })

  // Derive KPI summary metrics directly from loaded statements — no duplicate network calls
  const summaryData = useMemo(() => {
    return calculateSummary(statementsData?.statements || [])
  }, [statementsData])

  // Query partner companies ONLY when the admin clicks Generate Statement (not on initial invoice page load)
  const { data: companiesData, isLoading: isLoadingCompanies } = useCompanies(
    { limit: 100 },
    { enabled: isGenerateModalOpen }
  )

  // Derive unique partner companies for Filter Drawer and Generate Modal
  const uniqueCompanies = useMemo(() => {
    const list = companiesData?.items || companiesData?.companies
    if (list && list.length > 0) {
      return list.map((c) => ({ id: c.id, name: c.companyName || c.name }))
    }
    if (!statementsData?.statements) return []
    const map = new Map<string, string>()
    for (const s of statementsData.statements) {
      if (s.companyId && s.companyName) {
        map.set(s.companyId, s.companyName)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [companiesData, statementsData])

  const handleRefresh = () => {
    refetch()
  }

  const handleApplyFilters = (newFilters: StatementFilterValues) => {
    setAppliedFilters(newFilters)
  }

  const handleClearFilters = () => {
    setAppliedFilters({
      searchQuery: '',
      month: '',
      companyId: '',
      status: '',
    })
    setSelectedTab('ALL')
  }

  const activeFiltersCount = [
    Boolean(appliedFilters.month),
    Boolean(appliedFilters.companyId),
    Boolean(appliedFilters.status),
  ].filter(Boolean).length

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Responsive Toolbar: Mode Switcher (Left) + Actions (Right) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Billing Mode Switcher (3-col equal grid on mobile, inline pill on sm+, zero scroll) */}
        <div
          className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 w-full sm:w-auto shrink-0"
          role="group"
          aria-label="Billing mode"
        >
          <button
            type="button"
            aria-label="B2B Monthly Statements"
            aria-pressed={billingMode === 'B2B'}
            onClick={() => setBillingMode('B2B')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap text-center truncate ${
              billingMode === 'B2B'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">Statements</span>
            <span className="hidden sm:inline">B2B Monthly Statements</span>
          </button>
          <button
            type="button"
            aria-label="Completed B2B Trips"
            aria-pressed={billingMode === 'B2B_TRIPS'}
            onClick={() => setBillingMode('B2B_TRIPS')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap text-center truncate ${
              billingMode === 'B2B_TRIPS'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">B2B Trips</span>
            <span className="hidden sm:inline">Completed B2B Trips</span>
          </button>
          <button
            type="button"
            aria-label="B2C Individual Trips"
            aria-pressed={billingMode === 'B2C'}
            onClick={() => setBillingMode('B2C')}
            className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap text-center truncate ${
              billingMode === 'B2C'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">B2C Trips</span>
            <span className="hidden sm:inline">B2C Individual Trips</span>
          </button>
        </div>

        {/* Page Actions Toolbar (secondary utilities grouped left, primary CTA right) */}
        <div className="flex items-center justify-between sm:justify-end gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsExportMenuOpen((prev) => !prev)}
                aria-label="Export Statements"
                className="h-9 w-9 sm:w-auto sm:px-3.5 rounded-xl text-xs font-semibold bg-surface border border-border text-text hover:bg-page shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-text-muted shrink-0" />
                <span className="hidden sm:inline">Export</span>
              </button>

              {isExportMenuOpen && (
                <div
                  className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-48 bg-surface border border-border rounded-xl shadow-lg py-1.5 z-20 text-xs"
                  role="menu"
                >
                  <button
                    type="button"
                    onClick={() => {
                      exportInvoicesToCsv(statementsData?.statements || [])
                      setIsExportMenuOpen(false)
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-page text-text flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <FileText className="w-3.5 h-3.5 text-text-muted" />
                    <span>Export to CSV (.csv)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportInvoicesToExcel(statementsData?.statements || [])
                      setIsExportMenuOpen(false)
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-page text-text flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export to Excel (.xlsx)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Retail Packages */}
            <button
              type="button"
              onClick={() => setIsB2CPackagesOpen(true)}
              aria-label="Retail Packages"
              className="h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold bg-surface border border-border text-text hover:bg-page shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Package className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="sm:hidden">Packages</span>
              <span className="hidden sm:inline">Retail Packages</span>
            </button>

            {/* Primary CTA: Generate Statement */}
            <button
              type="button"
              onClick={() => setIsGenerateModalOpen(true)}
              aria-label="Generate Statement"
              className="h-9 px-3 sm:px-4 rounded-xl text-xs font-semibold bg-[#6F2794] hover:bg-[#5C1E7D] active:bg-[#4E1769] text-white shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">New Statement</span>
              <span className="hidden sm:inline">Generate Statement</span>
            </button>
          </div>

          {/* Refresh */}
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh statements"
            className="h-9 w-9 sm:w-auto sm:px-3.5 rounded-xl text-xs font-semibold bg-surface border border-border text-text hover:bg-page shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-text-muted shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {billingMode === 'B2C' ? (
        <B2CTripsBillingPanel />
      ) : billingMode === 'B2B_TRIPS' ? (
        <B2BCompletedTripsPanel />
      ) : (
        <>
          {/* 2. KPI Metrics Summary Cards */}
          <StatementMetricsCards summary={summaryData} isLoading={isLoading} />

          {/* 3. Statements Data Table & Workflow Tabs */}
          {isError ? (
            <QueryErrorState
              title="Failed to load statements"
              message="Could not fetch billing statements. Please try again."
              onRetry={() => void refetch()}
            />
          ) : (
            <StatementsTable
              statements={statementsData?.statements || []}
              isLoading={isLoading}
              selectedTab={selectedTab}
              onSelectTab={setSelectedTab}
              searchQuery={appliedFilters.searchQuery}
              onSearchChange={(search) => setAppliedFilters((prev) => ({ ...prev, searchQuery: search }))}
              selectedMonth={appliedFilters.month}
              onMonthChange={(month) => setAppliedFilters((prev) => ({ ...prev, month }))}
              selectedCompanyId={appliedFilters.companyId}
              onCompanyChange={(companyId) => setAppliedFilters((prev) => ({ ...prev, companyId }))}
              selectedStatusFilter={appliedFilters.status}
              onStatusFilterChange={(status) => setAppliedFilters((prev) => ({ ...prev, status }))}
              onClearFilters={handleClearFilters}
              onViewDetails={(s) => setInspectingStatement(s)}
              onSignOff={(s) => setSigningOffStatement(s)}
              onVerify={(s) => setVerifyingStatement(s)}
              onPublish={(s) => setPublishingStatement(s)}
              onSettle={(s) => setSettlingStatement(s)}
              summary={summaryData}
              onOpenFilterDrawer={() => setIsFilterDrawerOpen(true)}
              activeFiltersCount={activeFiltersCount}
            />
          )}
        </>
      )}

      {/* 4. Filter Drawer */}
      <StatementFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={appliedFilters}
        onApply={handleApplyFilters}
        onReset={handleClearFilters}
        companies={uniqueCompanies}
      />

      {/* 5. Generate Statement Modal */}
      <GenerateStatementModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        companies={uniqueCompanies.length > 0 ? uniqueCompanies : undefined}
        isLoadingCompanies={isLoadingCompanies}
      />

      {/* 6. Statement Inspection Drawer */}
      <StatementDetailDrawerContainer
        inspectingStatement={inspectingStatement}
        onClose={() => setInspectingStatement(null)}
        onSignOff={(s) => {
          setInspectingStatement(null)
          setSigningOffStatement(s)
        }}
        onVerify={(s) => {
          setInspectingStatement(null)
          setVerifyingStatement(s)
        }}
        onPublish={(s) => {
          setInspectingStatement(null)
          setPublishingStatement(s)
        }}
        onSettle={(s) => {
          setInspectingStatement(null)
          setSettlingStatement(s)
        }}
      />

      {/* 6. Sign-Off Modal (Step 1) */}
      <SignOffStatementModal
        isOpen={Boolean(signingOffStatement)}
        statement={signingOffStatement}
        onClose={() => setSigningOffStatement(null)}
      />

      {/* 7. Two-Person Verification Modal (Step 2) */}
      <VerifyStatementModal
        isOpen={Boolean(verifyingStatement)}
        statement={verifyingStatement}
        onClose={() => setVerifyingStatement(null)}
      />

      {/* 8. Publication Modal */}
      <PublishStatementModal
        isOpen={Boolean(publishingStatement)}
        statement={publishingStatement}
        onClose={() => setPublishingStatement(null)}
      />

      {/* 9. Settle Bank Payment Modal */}
      <SettleBankPaymentModal
        isOpen={Boolean(settlingStatement)}
        statement={settlingStatement}
        onClose={() => setSettlingStatement(null)}
      />

      {/* 10. B2C Packages Modal */}
      <B2CPackagesModal
        isOpen={isB2CPackagesOpen}
        onClose={() => setIsB2CPackagesOpen(false)}
      />
    </div>
  )
}

interface StatementDetailDrawerContainerProps {
  inspectingStatement: Statement | null
  onClose: () => void
  onSignOff: (statement: Statement) => void
  onVerify: (statement: Statement) => void
  onPublish: (statement: Statement) => void
  onSettle: (statement: Statement) => void
}

function StatementDetailDrawerContainer({
  inspectingStatement,
  onClose,
  onSignOff,
  onVerify,
  onPublish,
  onSettle,
}: StatementDetailDrawerContainerProps) {
  const { data: detailedStatement, isLoading } = useStatement(inspectingStatement?.id)

  return (
    <StatementDetailDrawer
      isOpen={Boolean(inspectingStatement)}
      statement={detailedStatement ?? inspectingStatement}
      isLoadingDetails={isLoading}
      onClose={onClose}
      onSignOff={onSignOff}
      onVerify={onVerify}
      onPublish={onPublish}
      onSettle={onSettle}
    />
  )
}
