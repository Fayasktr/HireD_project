import { useState, useEffect } from 'react'
import {
  Building2,
  Search,
  Plus,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { B2BMetricsCards } from '@/Features/B2B/Components/B2BMetricsCards'
import { B2BTable } from '@/Features/B2B/Components/B2BTable'
import { CreateCompanyModal } from '@/Features/B2B/Components/CreateCompanyModal'
import { EditCompanyModal } from '@/Features/B2B/Components/EditCompanyModal'
import { SuspendCompanyModal } from '@/Features/B2B/Components/SuspendCompanyModal'
import { CommissionConfigModal } from '@/Features/B2B/Components/CommissionConfigModal'
import { CompanyDetailDrawer } from '@/Features/B2B/Components/CompanyDetailDrawer'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

export function B2BAccountsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const limit = 10

  // 300ms Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Queries
  const { data, isLoading, isError, error, refetch, isFetching } = useCompanies({
    search: debouncedSearch || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    limit,
  })

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [statusModalCompany, setStatusModalCompany] = useState<{
    company: Company
    targetStatus: CompanyStatus
  } | null>(null)
  const [commissionCompany, setCommissionCompany] = useState<Company | null>(null)
  const [selectedDrawerCompany, setSelectedDrawerCompany] = useState<Company | null>(null)

  const companiesList = data?.items || []
  const total = data?.pagination?.total ?? companiesList.length
  const totalPages = data?.pagination?.totalPages ?? Math.max(1, Math.ceil(total / limit))

  // KPI Metrics Calculation
  const metrics = data?.summary || {
    totalCompanies: total,
    activeCompanies: companiesList.filter((c) => c.status === 'ACTIVE').length,
    suspendedCompanies: companiesList.filter((c) => c.status === 'SUSPENDED').length,
    avgDriverSplit:
      companiesList.length > 0
        ? Math.round(
            (companiesList.reduce(
              (acc, c) => acc + (c.activeCommissionConfig?.driverSharePct ?? 30),
              0
            ) /
              companiesList.length) *
              10
          ) / 10
        : 30,
  }

  const handleEditClick = (company: Company) => {
    setEditingCompany(company)
  }

  const handleCommissionClick = (company: Company) => {
    setCommissionCompany(company)
  }

  const handleStatusClick = (company: Company, targetStatus: CompanyStatus) => {
    setStatusModalCompany({ company, targetStatus })
  }

  const handleSelectCompany = (company: Company) => {
    setSelectedDrawerCompany(company)
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Building2 className="w-7 h-7 text-brand" />
            <span>Corporate Partners (B2B)</span>
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Manage corporate client accounts, GSTIN commercial billing metadata, payout split configurations, and tenant lifecycles.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5"
            aria-label="Refresh data"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Onboard Partner</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <B2BMetricsCards
        totalCompanies={metrics.totalCompanies}
        activeCompanies={metrics.activeCompanies}
        suspendedCompanies={metrics.suspendedCompanies}
        avgDriverSplit={metrics.avgDriverSplit}
      />

      {/* Filters & Search Toolbar */}
      <div className="bg-surface border border-border rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search by legal name, GSTIN, SPOC email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-page border border-border rounded-xl text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 transition-all"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-page border border-border rounded-xl self-start md:self-auto">
          {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status)
                setPage(1)
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-surface text-brand shadow-xs border border-border/80'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {status === 'ALL' ? 'All Partners' : status}
            </button>
          ))}
        </div>
      </div>

      {/* Error Alert */}
      {isError && (
        <Alert variant="error" className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{getApiErrorMessage(error)}</span>
        </Alert>
      )}

      {/* Data Table */}
      <B2BTable
        companies={companiesList}
        isLoading={isLoading}
        onSelectCompany={handleSelectCompany}
        onEditCompany={handleEditClick}
        onConfigCommission={handleCommissionClick}
        onToggleStatus={handleStatusClick}
      />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-text-muted">
            Showing <span className="font-semibold text-text">{companiesList.length}</span> of{' '}
            <span className="font-semibold text-text">{total}</span> corporate accounts
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isLoading}
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <span className="text-xs font-medium text-text px-2">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Onboard Partner Modal */}
      <CreateCompanyModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => refetch()}
      />

      {/* Edit Company Profile Modal */}
      <EditCompanyModal
        company={editingCompany}
        isOpen={Boolean(editingCompany)}
        onClose={() => setEditingCompany(null)}
        onSuccess={() => {
          refetch()
          if (selectedDrawerCompany && editingCompany && selectedDrawerCompany.id === editingCompany.id) {
            setSelectedDrawerCompany(null)
          }
        }}
      />

      {/* Suspend / Reactivate Confirmation Modal */}
      {statusModalCompany && (
        <SuspendCompanyModal
          company={statusModalCompany.company}
          targetStatus={statusModalCompany.targetStatus}
          isOpen={Boolean(statusModalCompany)}
          onClose={() => setStatusModalCompany(null)}
          onSuccess={() => {
            refetch()
            if (selectedDrawerCompany && selectedDrawerCompany.id === statusModalCompany.company.id) {
              setSelectedDrawerCompany(null)
            }
          }}
        />
      )}

      {/* Commission Configuration & Forward Rate Updates */}
      <CommissionConfigModal
        company={commissionCompany}
        isOpen={Boolean(commissionCompany)}
        onClose={() => setCommissionCompany(null)}
        onSuccess={() => {
          refetch()
        }}
      />

      {/* Company 360 Detail Drawer */}
      <CompanyDetailDrawer
        company={selectedDrawerCompany}
        isOpen={Boolean(selectedDrawerCompany)}
        onClose={() => setSelectedDrawerCompany(null)}
        onEdit={(company) => {
          setSelectedDrawerCompany(null)
          setEditingCompany(company)
        }}
        onConfigCommission={(company) => {
          setSelectedDrawerCompany(null)
          setCommissionCompany(company)
        }}
        onToggleStatus={(company, targetStatus) => {
          setSelectedDrawerCompany(null)
          setStatusModalCompany({ company, targetStatus })
        }}
      />
    </div>
  )
}
