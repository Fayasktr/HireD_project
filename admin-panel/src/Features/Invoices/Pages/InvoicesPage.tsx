import { useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { StatementMetricsCards } from '../Components/StatementMetricsCards'
import { StatementsTable } from '../Components/StatementsTable'
import { GenerateStatementModal } from '../Components/GenerateStatementModal'
import { StatementDetailDrawer } from '../Components/StatementDetailDrawer'
import { SignOffStatementModal } from '../Components/SignOffStatementModal'
import { VerifyStatementModal } from '../Components/VerifyStatementModal'
import { PublishStatementModal } from '../Components/PublishStatementModal'
import { useStatements, useStatementsSummary } from '../Hooks/UseStatementQueries'
import type { Statement, StatementStatus } from '../Types'

export function InvoicesPage() {
  const [selectedStatus, setSelectedStatus] = useState<StatementStatus | 'ALL'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('')

  // Modals state
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false)
  const [inspectingStatement, setInspectingStatement] = useState<Statement | null>(null)
  const [signingOffStatement, setSigningOffStatement] = useState<Statement | null>(null)
  const [verifyingStatement, setVerifyingStatement] = useState<Statement | null>(null)
  const [publishingStatement, setPublishingStatement] = useState<Statement | null>(null)

  const { data: statementsData, isLoading, refetch } = useStatements({
    status: selectedStatus,
    search: searchQuery,
    month: selectedMonth || undefined,
  })

  const { data: summaryData, isLoading: isSummaryLoading, refetch: refetchSummary } = useStatementsSummary()

  const handleRefresh = () => {
    refetch()
    refetchSummary()
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-text">
              Invoices & Statements Desk
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
              Two-Person Rule
            </span>
          </div>
          <p className="text-sm text-text-muted mt-1">
            Audit, verify, and publish consolidated month-end freight statements for B2B logistics partners.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={handleRefresh}
            className="cursor-pointer flex items-center gap-1.5"
            aria-label="Refresh statements"
          >
            <RefreshCw className="w-4 h-4 text-text-muted" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            onClick={() => setIsGenerateModalOpen(true)}
            className="bg-primary hover:bg-primary-hover text-white cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Statement</span>
          </Button>
        </div>
      </div>

      {/* KPI Metrics Cards */}
      <StatementMetricsCards summary={summaryData} isLoading={isSummaryLoading} />

      {/* Statements Data Table */}
      <StatementsTable
        statements={statementsData?.statements || []}
        isLoading={isLoading}
        selectedStatus={selectedStatus}
        onSelectStatus={setSelectedStatus}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        onViewDetails={(s) => setInspectingStatement(s)}
        onSignOff={(s) => setSigningOffStatement(s)}
        onVerify={(s) => setVerifyingStatement(s)}
        onPublish={(s) => setPublishingStatement(s)}
      />

      {/* Generate Statement Modal */}
      <GenerateStatementModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
      />

      {/* Statement Inspection Drawer */}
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
      />

      {/* Sign-Off Modal (Step 1) */}
      <SignOffStatementModal
        isOpen={Boolean(signingOffStatement)}
        statement={signingOffStatement}
        onClose={() => setSigningOffStatement(null)}
      />

      {/* Two-Person Verification Modal (Step 2) */}
      <VerifyStatementModal
        isOpen={Boolean(verifyingStatement)}
        statement={verifyingStatement}
        onClose={() => setVerifyingStatement(null)}
      />

      {/* Publication Modal */}
      <PublishStatementModal
        isOpen={Boolean(publishingStatement)}
        statement={publishingStatement}
        onClose={() => setPublishingStatement(null)}
      />
    </div>
  )
}
