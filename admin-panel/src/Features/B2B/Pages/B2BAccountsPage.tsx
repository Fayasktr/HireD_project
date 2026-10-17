import { useState, useEffect } from 'react'
import {
  Search,
  Plus,
  HelpCircle,
  Bell,
} from 'lucide-react'
import { B2BMetricsCards } from '@/Features/B2B/Components/B2BMetricsCards'
import { B2BTable } from '@/Features/B2B/Components/B2BTable'
import { CreateCompanyModal } from '@/Features/B2B/Components/CreateCompanyModal'
import { EditCompanyModal } from '@/Features/B2B/Components/EditCompanyModal'
import { SuspendCompanyModal } from '@/Features/B2B/Components/SuspendCompanyModal'
import { CommissionConfigModal } from '@/Features/B2B/Components/CommissionConfigModal'
import { CompanyDetailDrawer } from '@/Features/B2B/Components/CompanyDetailDrawer'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

export function B2BAccountsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const limit = 6 // Matches the reference design (6 items per page)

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
    search: debouncedSearch || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    limit,
  })

  // Modals & Drawer State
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

  const metrics = data?.summary || {
    totalCompanies: total,
    activeCompanies: companiesList.filter((c) => c.status === 'ACTIVE').length,
    suspendedCompanies: companiesList.filter((c) => c.status === 'SUSPENDED').length,
    avgDriverSplit: 30,
  }

  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1
  const endRecord = Math.min(page * limit, total)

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
    <div className="p-8 max-w-[1400px] mx-auto space-y-6 font-sans">
      {/* Top Bar with Help & Notification Bell */}
      <div className="flex items-center justify-end gap-3 text-gray-500">
        <button
          type="button"
          aria-label="Help & Documentation"
          className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-5 h-5" />
        </button>
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <Bell className="w-5 h-5" />
          </button>
          <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            3
          </span>
        </div>
      </div>

      {/* Page Title & Add Company Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Companies
          </h1>
          <p className="text-sm text-gray-400 mt-1 font-normal">
            B2B partner accounts and their payout splits
          </p>
        </div>

        <button
          type="button"
          aria-label="Onboard Partner"
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-[#4F46E5] hover:bg-[#4338CA] text-white px-4 py-2.5 rounded-xl font-medium text-sm flex items-center gap-1.5 shadow-sm transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Company</span>
        </button>
      </div>

      {/* 3 Metric Cards */}
      <B2BMetricsCards
        totalCompanies={metrics.totalCompanies}
        activeCompanies={metrics.activeCompanies}
        suspendedCompanies={metrics.suspendedCompanies}
        isLoading={isLoading}
      />

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-6 space-y-4">
        {/* Search & Status Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              aria-label="Search by legal name, GSTIN, SPOC email"
              placeholder="Search by company, contact or email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#F9FAFB] border border-gray-200/80 rounded-full text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>

          {/* Status Segmented Pills */}
          <div className="flex items-center gap-1 self-start sm:self-auto">
            <button
              type="button"
              aria-label="All Partners"
              onClick={() => {
                setStatusFilter('ALL')
                setPage(1)
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 font-medium'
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === 'ACTIVE'
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 font-medium'
              }`}
            >
              Active ({metrics.activeCompanies})
            </button>
            <button
              type="button"
              aria-label="SUSPENDED"
              onClick={() => {
                setStatusFilter('SUSPENDED')
                setPage(1)
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === 'SUSPENDED'
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 font-medium'
              }`}
            >
              Inactive ({metrics.suspendedCompanies})
            </button>
          </div>
        </div>

        {/* Data Table */}
        <B2BTable
          companies={companiesList}
          isLoading={isLoading}
          onSelectCompany={handleSelectCompany}
          onEditCompany={handleEditClick}
          onConfigCommission={handleCommissionClick}
          onToggleStatus={handleStatusClick}
        />

        {/* Pagination Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-400 font-normal">
            Showing <span className="font-semibold text-gray-700">{startRecord}</span> to{' '}
            <span className="font-semibold text-gray-700">{endRecord}</span> of{' '}
            <span className="font-semibold text-gray-700">{total}</span> companies
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isLoading}
              className="px-2 py-1 text-xs font-medium text-gray-500 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Previous
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                  p === page
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="px-2 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next
            </button>
          </div>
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
