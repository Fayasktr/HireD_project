import { useState, useEffect } from 'react'
import {
  Search,
  Plus,
  IndianRupee,
} from 'lucide-react'
import { B2BMetricsCards } from '@/Features/B2B/Components/B2BMetricsCards'
import { B2BTable } from '@/Features/B2B/Components/B2BTable'
import { CreateCompanyModal } from '@/Features/B2B/Components/CreateCompanyModal'
import { EditCompanyModal } from '@/Features/B2B/Components/EditCompanyModal'
import { SuspendCompanyModal } from '@/Features/B2B/Components/SuspendCompanyModal'
import { CompanyDetailDrawer } from '@/Features/B2B/Components/CompanyDetailDrawer'
import { ClientPriceChartModal } from '@/Features/B2B/Components/ClientPriceChartModal'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

export function B2BAccountsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'ALL'>('ALL')
  const [regionFilter, setRegionFilter] = useState<string>('')
  const [page, setPage] = useState(1)
  const limit = 10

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
  const { data, isLoading, refetch } = useCompanies({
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
  const [selectedDrawerCompany, setSelectedDrawerCompany] = useState<Company | null>(null)

  const companiesList = data?.items || []
  const total = data?.pagination?.total ?? companiesList.length
  const totalPages = data?.pagination?.totalPages ?? Math.max(1, Math.ceil(total / limit))

  const metrics = data?.summary || {
    totalCompanies: total,
    activeCompanies: companiesList.filter((c) => c.status === 'ACTIVE').length,
    pendingCompanies: companiesList.filter((c) => c.status === 'PENDING').length,
    suspendedCompanies: companiesList.filter((c) => c.status === 'SUSPENDED').length,
    avgDriverSplit: 30,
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
    setSelectedDrawerCompany(company)
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Action Header */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          aria-label="Global Client Price Chart"
          onClick={() => setIsGlobalPriceChartModalOpen(true)}
          className="bg-surface hover:bg-page border border-border text-text px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
        >
          <IndianRupee className="w-4 h-4 text-primary" />
          <span>Global Client Price Chart</span>
        </button>

        <button
          type="button"
          aria-label="Onboard Partner"
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-primary hover:bg-primary-hover active:bg-primary-dark active:scale-[0.98] text-white px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Company</span>
        </button>
      </div>

      {/* 4 Metric Cards */}
      <B2BMetricsCards
        totalCompanies={metrics.totalCompanies}
        activeCompanies={metrics.activeCompanies}
        pendingCompanies={metrics.pendingCompanies ?? 0}
        suspendedCompanies={metrics.suspendedCompanies}
        isLoading={isLoading}
      />

      {/* Search & Filter Controls Card */}
      <div className="bg-surface rounded-2xl border border-border p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
        {/* Search Input on the LEFT */}
        <div className="relative w-full sm:w-80 shrink-0">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search by company, contact or email"
            placeholder="Search by company, contact or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-2 text-xs text-text placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors shadow-2xs"
          />
        </div>

        {/* Region & Status Filter Controls on the RIGHT */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end text-xs font-medium">
          {activeRegions.length > 0 && (
            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => {
                setRegionFilter(e.target.value)
                setPage(1)
              }}
              className="bg-surface border border-border rounded-xl px-3 py-1.5 text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">All Regions</option>
              {activeRegions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name} ({region.code})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            aria-label="All Partners"
            onClick={() => {
              setStatusFilter('ALL')
              setPage(1)
            }}
            className={`px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'bg-page/70 text-text-muted hover:text-text hover:bg-gray-100'
            }`}
          >
            All ({metrics.totalCompanies})
          </button>
          <button
            type="button"
            aria-label="ACTIVE"
            onClick={() => {
              setStatusFilter('ACTIVE')
              setPage(1)
            }}
            className={`px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'ACTIVE'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'bg-page/70 text-text-muted hover:text-text hover:bg-gray-100'
            }`}
          >
            Active ({metrics.activeCompanies})
          </button>
          <button
            type="button"
            aria-label="INVITED"
            onClick={() => {
              setStatusFilter('PENDING')
              setPage(1)
            }}
            className={`px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'PENDING'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'bg-page/70 text-text-muted hover:text-text hover:bg-gray-100'
            }`}
          >
            Invited ({metrics.pendingCompanies ?? 0})
          </button>
          <button
            type="button"
            aria-label="SUSPENDED"
            onClick={() => {
              setStatusFilter('SUSPENDED')
              setPage(1)
            }}
            className={`px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'SUSPENDED'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'bg-page/70 text-text-muted hover:text-text hover:bg-gray-100'
            }`}
          >
            Suspended ({metrics.suspendedCompanies})
          </button>
        </div>
      </div>

      {/* company cards list */}
      <B2BTable
        companies={companiesList}
        isLoading={isLoading}
        onSelectCompany={handleSelectCompany}
        onEditCompany={handleEditClick}
        onConfigurePriceChart={(company) => setPriceChartCompany(company)}
        onToggleStatus={handleStatusClick}
      />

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

      {/* company detail drawer */}
      <CompanyDetailDrawer
        company={selectedDrawerCompany}
        isOpen={Boolean(selectedDrawerCompany)}
        onClose={() => setSelectedDrawerCompany(null)}
        onEdit={(company) => {
          setSelectedDrawerCompany(null)
          setEditingCompany(company)
        }}
        onToggleStatus={(company, targetStatus) => {
          setSelectedDrawerCompany(null)
          setStatusModalCompany({ company, targetStatus })
        }}
      />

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

