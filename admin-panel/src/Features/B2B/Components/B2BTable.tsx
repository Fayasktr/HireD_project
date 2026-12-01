import React from 'react'
import {
  Building2,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  IndianRupee,
} from 'lucide-react'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

interface B2BTableProps {
  companies: Company[]
  isLoading: boolean
  canManageCompanies?: boolean
  onSelectCompany: (company: Company) => void
  onEditCompany: (company: Company) => void
  onConfigurePriceChart?: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString)
    const day = d.toLocaleDateString('en-GB', { day: '2-digit' })
    const month = d.toLocaleDateString('en-GB', { month: 'short' })
    const year = d.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return isoString
  }
}

export const B2BTable: React.FC<B2BTableProps> = ({
  companies,
  isLoading,
  canManageCompanies = true,
  onSelectCompany,
  onEditCompany,
  onConfigurePriceChart,
  onToggleStatus,
}) => {
  if (isLoading && companies.length === 0) {
    return (
      <div className="py-20 text-center bg-surface border border-border rounded-2xl">
        <div className="inline-block animate-spin w-9 h-9 border-3 border-primary border-t-transparent rounded-full mb-4" />
        <p className="text-sm font-medium text-text-muted">Loading companies...</p>
      </div>
    )
  }

  if (companies.length === 0) {
    return (
      <div className="py-20 text-center bg-surface border border-border rounded-2xl">
        <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-text">No Companies Found</h3>
        <p className="text-sm text-text-muted mt-1 max-w-sm mx-auto">
          Try adjusting your search criteria or register a new company profile.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="company-list">
      {companies.map((company) => {
        const isActive = company.status === 'ACTIVE'
        const isPending = company.status === 'PENDING'
        const isSuspended = company.status === 'SUSPENDED'

        const badgeClass = isActive
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : isPending
            ? 'bg-amber-50 text-amber-700 border-amber-200'
            : 'bg-rose-50 text-rose-700 border-rose-200'
        const dotClass = isActive ? 'bg-emerald-500' : isPending ? 'bg-amber-500' : 'bg-rose-500'
        const badgeLabel = isActive ? 'Active' : isPending ? 'Invited' : 'Suspended'

        return (
          <div
            key={company.id}
            data-testid={`company-card-${company.id}`}
            onClick={() => onSelectCompany(company)}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all cursor-pointer flex flex-col xl:flex-row xl:items-center justify-between gap-5 group"
          >
            {/* company details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 flex-1 items-center">
              {/* company name */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                    {badgeLabel}
                  </span>
                </div>

                <div className="font-bold text-text text-base group-hover:text-primary transition-colors mt-2 truncate">
                  {company.name}
                </div>

                <span className="text-text-muted text-xs block mt-0.5 font-medium">
                  Added: {formatDate(company.createdAt)}
                </span>
              </div>

              {/* spoc contact */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Contact Person (SPOC)
                </span>
                <div className="font-semibold text-text text-sm mt-1 truncate">
                  {company.spoc?.name || 'Unassigned'}
                </div>
                <div className="text-xs text-text-muted mt-0.5 truncate">
                  {company.spoc?.email || '—'}
                </div>
                <div className="text-xs font-mono text-text-muted mt-0.5">
                  {company.spoc?.phone || '—'}
                </div>
              </div>

              {/* account details */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Account Details
                </span>
                <span className="text-xs font-semibold text-text block mt-1">
                  Corporate Enterprise
                </span>
                <span className="text-[11px] text-text-muted block mt-0.5">
                  Joined: {formatDate(company.createdAt)}
                </span>
              </div>
            </div>

            {/* action buttons */}
            <div
              className="flex items-center justify-end gap-2 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onSelectCompany(company)}
                className="px-4 py-2 text-xs font-semibold text-text bg-white border border-border rounded-xl hover:bg-gray-50 hover:border-gray-300 shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
              >
                View
              </button>

              {canManageCompanies && (
                <button
                  type="button"
                  aria-label="Edit Profile"
                  title="Edit Operational Details"
                  onClick={() => onEditCompany(company)}
                  className="p-2 text-text-muted hover:text-text rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                aria-label={`Rate Chart - ${company.name}`}
                title={`Rate Chart - ${company.name}`}
                onClick={() => onConfigurePriceChart?.(company)}
                className="p-2 text-text-muted hover:text-[#6F2794] rounded-xl hover:bg-purple-50 transition-colors cursor-pointer"
              >
                <IndianRupee className="w-4 h-4" />
              </button>

              {canManageCompanies && (
                <button
                  type="button"
                  aria-label={isSuspended ? 'Reactivate Account' : 'Suspend Account'}
                  title={isSuspended ? 'Reactivate Account' : 'Suspend Account'}
                  onClick={() => onToggleStatus(company, isSuspended ? 'ACTIVE' : 'SUSPENDED')}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isSuspended
                      ? 'text-text-muted hover:text-emerald-600 hover:bg-emerald-50'
                      : 'text-text-muted hover:text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  {isSuspended ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
