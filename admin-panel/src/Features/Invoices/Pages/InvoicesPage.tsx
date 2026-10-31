import { useState, useMemo } from 'react'
import { Plus, RefreshCw, ShieldCheck, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { StatementMetricsCards } from '../Components/StatementMetricsCards'
import { StatementsTable } from '../Components/StatementsTable'
import { GenerateStatementModal } from '../Components/GenerateStatementModal'
import { StatementDetailDrawer } from '../Components/StatementDetailDrawer'
import { StatementFilterDrawer, type StatementFilterValues } from '../Components/StatementFilterDrawer'
import { SignOffStatementModal } from '../Components/SignOffStatementModal'
import { VerifyStatementModal } from '../Components/VerifyStatementModal'
import { PublishStatementModal } from '../Components/PublishStatementModal'
import { SettleBankPaymentModal } from '../Components/SettleBankPaymentModal'
import { useStatements } from '../Hooks/UseStatementQueries'
import { calculateSummary } from '../Api/StatementApi'
import { exportInvoicesToCsv, exportInvoicesToExcel } from '../Utils/InvoicesExport'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import type { Statement, StatementWorkflowTab } from '../Types'

export function InvoicesPage() {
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
  const { data: statementsData, isLoading, refetch } = useStatements({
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

  const { data: companiesData, isLoading: isLoadingCompanies } = useCompanies({ limit: 100 })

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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF] mb-2.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#7E22CE]" />
            <span>TWO-PERSON VERIFICATION</span>
            <span className="sr-only">Two-Person Rule: Dual Admin Sign-Off Required</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Invoices & Statements Desk</h1>
          <p className="text-xs text-slate-500 mt-1">Review monthly partner statements, verify in two stages, and release payments after approval.</p>
        </div>
      {/* 1. Page Actions Toolbar */}
      <div className="flex items-center justify-end gap-1.5 sm:gap-3">
        {/* Export Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsExportMenuOpen((prev) => !prev)}
            aria-label="Export Statements"
            className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0" />
            <span>Export</span>
          </button>

          {isExportMenuOpen && (
            <div
              className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-20 text-xs"
              role="menu"
            >
              <button
                type="button"
                onClick={() => {
                  exportInvoicesToCsv(statementsData?.statements || [])
                  setIsExportMenuOpen(false)
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer font-medium"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>Export to CSV (.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  exportInvoicesToExcel(statementsData?.statements || [])
                  setIsExportMenuOpen(false)
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer font-medium"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export to Excel (.xlsx)</span>
              </button>
            </div>
          )}
        </div>

        {/* Refresh */}
        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Refresh statements"
          className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>

        {/* Generate Statement Primary Action */}
        <button
          type="button"
          onClick={() => setIsGenerateModalOpen(true)}
          aria-label="Generate Statement"
          className="h-9 sm:h-10 px-3 sm:px-5 rounded-xl text-xs font-semibold bg-[#6F2794] hover:bg-[#5C1E7D] active:bg-[#4E1769] text-white shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="hidden min-[420px]:inline">Generate </span>
          <span>Statement</span>
        </button>
      </div>

      </div>

      {/* 2. KPI Metrics Summary Cards */}
      <StatementMetricsCards summary={summaryData} isLoading={isLoading} />

      {/* 3. Statements Data Table & Workflow Tabs */}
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
      <StatementDetailDrawer
        isOpen={Boolean(inspectingStatement)}
        statement={inspectingStatement}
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
    </div>
  )
}
