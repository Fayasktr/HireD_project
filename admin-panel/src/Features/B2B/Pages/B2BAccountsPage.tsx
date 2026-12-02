import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  IndianRupee,
  MapPin,
  LayoutGrid,
  ChevronDown,
  X,
} from 'lucide-react'
import { COMPANIES } from '@/Lib/Constants'
import { B2BMetricsCards } from '@/Features/B2B/Components/B2BMetricsCards'
import { B2BTable } from '@/Features/B2B/Components/B2BTable'
import { CreateCompanyModal } from '@/Features/B2B/Components/CreateCompanyModal'
import { EditCompanyModal } from '@/Features/B2B/Components/EditCompanyModal'
import { SuspendCompanyModal } from '@/Features/B2B/Components/SuspendCompanyModal'
import { ClientPriceChartModal } from '@/Features/B2B/Components/ClientPriceChartModal'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

export function B2BAccountsPage() {
  const navigate = useNavigate()
  const { can, role } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const canManageCompanies = can('companies:manage')
  const canViewGlobalPriceChart = canViewPrices || role === 'HR'
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'ALL'>('ALL')
  const [regionFilter, setRegionFilter] = useState<string>('')
  const [page, setPage] = useState(1)
  const limit = 12

  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const activeRegions = regionsData?.items || []

  // 300ms Search Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Query Companies
  const { data, isLoading, isError, refetch } = useCompanies({
    search: debouncedSearch.trim() || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    regionId: regionFilter || undefined,
    page,
    limit,
  })

  // Modals & Drawer State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isGlobalPriceChartModalOpen, setIsGlobalPriceChartModalOpen] = useState(false)
  const [priceChartCompany, setPriceChartCompany] = useState<Company | null>(null)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [statusModalCompany, setStatusModalCompany] = useState<{
    company: Company
    targetStatus: CompanyStatus
  } | null>(null)

  const companiesList = data?.items || []
  const total = data?.pagination?.total ?? companiesList.length
  const totalPages = data?.pagination?.totalPages ?? Math.max(1, Math.ceil(total / limit))

  const metrics = data?.summary || {
    totalCompanies: total,
    activeCompanies: companiesList.filter((c) => c.status === 'ACTIVE').length,
    inactiveCompanies: 0,
    invitedCompanies: companiesList.filter((c) => c.status === 'PENDING').length,
    pendingCompanies: companiesList.filter((c) => c.status === 'PENDING').length,
    suspendedCompanies: companiesList.filter((c) => c.status === 'SUSPENDED').length,
  }

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1
  const endRecord = Math.min(page * limit, total)

  const handleEditClick = (company: Company) => {
    setEditingCompany(company)
  }

  const handleStatusClick = (company: Company, targetStatus: CompanyStatus) => {
    setStatusModalCompany({ company, targetStatus })
  }

  const handleSelectCompany = (company: Company) => {
    navigate(`${COMPANIES}/${company.id}`)
  }

  return (
    <div className="space-y-4 sm:space-y-5 font-sans">
      {/* Page Action Header */}
      <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
        {canViewGlobalPriceChart && (
          <button
            type="button"
            aria-label="Global Client Price Chart"
            onClick={() => setIsGlobalPriceChartModalOpen(true)}
            className="h-8 sm:h-9 lg:h-10 bg-surface hover:bg-page border border-border text-text px-2.5 sm:px-3 lg:px-4 rounded-lg sm:rounded-xl font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 lg:gap-2 shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap"
          >
            <IndianRupee className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-primary shrink-0" />
            <span>Global Client Price Chart</span>
          </button>
        )}

        {canManageCompanies && (
          <button
            type="button"
            aria-label="Onboard Partner"
            onClick={() => setIsCreateModalOpen(true)}
            className="h-8 sm:h-9 lg:h-10 bg-primary hover:bg-primary-hover active:bg-primary-dark active:scale-[0.98] text-white px-2.5 sm:px-3 lg:px-4 rounded-lg sm:rounded-xl font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 lg:gap-2 shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Add Company</span>
          </button>
        )}
      </div>

      {/* 5 Metric Cards */}
      <B2BMetricsCards
        totalCompanies={metrics.totalCompanies}
        activeCompanies={metrics.activeCompanies}
        inactiveCompanies={metrics.inactiveCompanies ?? 0}
        pendingCompanies={metrics.invitedCompanies ?? metrics.pendingCompanies ?? 0}
        suspendedCompanies={metrics.suspendedCompanies}
        isLoading={isLoading}
      />

      {/* Search & Filter Controls Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        {/* Search Input on the LEFT */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search by company, contact or email"
            placeholder="Search by company, contact or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full h-9 sm:h-10 bg-surface border border-border rounded-xl pl-10 pr-9 text-xs text-text placeholder:text-text-muted/70 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors shadow-2xs"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Region, Status & Filter Drawer Controls on the RIGHT */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 shrink-0 text-xs font-medium">
          {activeRegions.length > 0 && (
            <div className="relative min-w-0">
              <MapPin className="w-3.5 h-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Filter by region"
                value={regionFilter}
                onChange={(e) => {
                  setRegionFilter(e.target.value)
                  setPage(1)
                }}
                className="w-full sm:w-auto sm:max-w-[190px] appearance-none h-9 sm:h-10 bg-surface border border-border rounded-xl pl-8 pr-7 text-xs font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-2xs cursor-pointer truncate"
              >
                <option value="">All Regions</option>
                {activeRegions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name} ({region.code})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-text-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          <div className={`relative min-w-0 ${activeRegions.length === 0 ? 'col-span-2 sm:col-span-1' : ''}`}>
            <LayoutGrid className="w-3.5 h-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as CompanyStatus | 'ALL')
                setPage(1)
              }}
              className="w-full sm:w-auto appearance-none h-9 sm:h-10 bg-surface border border-border rounded-xl pl-8 pr-7 text-xs font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-2xs cursor-pointer truncate"
            >
              <option value="ALL">All Status ({metrics.totalCompanies})</option>
              <option value="ACTIVE">Active ({metrics.activeCompanies})</option>
              <option value="PENDING">Invited ({metrics.pendingCompanies ?? 0})</option>
              <option value="SUSPENDED">Suspended ({metrics.suspendedCompanies})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* company cards list */}
      {isError ? (
        <QueryErrorState
          title="Failed to load companies"
          message="Could not fetch corporate partner accounts. Please try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <B2BTable
          companies={companiesList}
          isLoading={isLoading}
          canManageCompanies={canManageCompanies}
          canViewPriceChart={canViewGlobalPriceChart}
          onSelectCompany={handleSelectCompany}
          onEditCompany={handleEditClick}
          onConfigurePriceChart={(company) => setPriceChartCompany(company)}
          onToggleStatus={handleStatusClick}
        />
      )}

      {/* Pagination Footer */}
      <div className="p-4 sm:px-6 bg-surface rounded-2xl border border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted shadow-2xs">
        <p className="text-xs text-text-muted font-normal">
          Showing <span className="font-semibold text-text">{startRecord}</span> to{' '}
          <span className="font-semibold text-text">{endRecord}</span> of{' '}
          <span className="font-semibold text-text">{total}</span> companies
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || isLoading}
            className="px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Previous
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              className={`w-8 h-8 rounded-xl text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                p === page
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {p}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || isLoading}
            className="px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Next
          </button>
        </div>
      </div>

      {/* Onboard Company Modal */}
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
          }}
        />
      )}

      {/* Global Client Price Chart Modal */}
      <ClientPriceChartModal
        isOpen={isGlobalPriceChartModalOpen}
        onClose={() => setIsGlobalPriceChartModalOpen(false)}
        company={null}
      />

      {/* Company Client Price Chart Modal */}
      <ClientPriceChartModal
        isOpen={Boolean(priceChartCompany)}
        onClose={() => setPriceChartCompany(null)}
        company={priceChartCompany}
      />
    </div>
  )
}

