import React from 'react'
import {
  Building2,
  Pencil,
  SlidersHorizontal,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

interface B2BTableProps {
  companies: Company[]
  isLoading: boolean
  onSelectCompany: (company: Company) => void
  onEditCompany: (company: Company) => void
  onConfigCommission: (company: Company) => void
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
  onSelectCompany,
  onEditCompany,
  onConfigCommission,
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
        const driverSplit = company.activeCommissionConfig?.driverSharePct ?? 30
        const hiredSplit = company.activeCommissionConfig?.hiredSharePct ?? 70
        const isActive = company.status === 'ACTIVE'

        return (
          <div
            key={company.id}
            data-testid={`company-card-${company.id}`}
            onClick={() => onSelectCompany(company)}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all cursor-pointer flex flex-col xl:flex-row xl:items-center justify-between gap-5 group"
          >
            {/* Grid of Essential Company Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
              {/* 1. Company Name & GSTIN */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isActive ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    />
                    {isActive ? 'Active' : 'Suspended'}
                  </span>
                  <span className="text-[11px] text-text-muted font-mono tracking-tight">
                    {company.gstin}
                  </span>
                </div>

                <div className="font-bold text-text text-base group-hover:text-primary transition-colors mt-2 truncate">
                  {company.name}
                </div>

                <span className="text-text-muted text-xs block mt-0.5 font-medium">
                  Added: {formatDate(company.createdAt)}
                </span>
              </div>

              {/* 2. SPOC Contact Details */}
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

              {/* 3. Payout Split */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Payout Split
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-extrabold text-sm text-text">
                    {driverSplit}% <span className="text-[11px] font-normal text-text-muted">Driver</span>
                  </span>
                  <span className="text-text-muted text-xs">/</span>
                  <span className="font-bold text-xs text-primary">
                    {hiredSplit}% <span className="text-[11px] font-normal text-text-muted">HireD</span>
                  </span>
                </div>
                <div className="w-36 h-2 bg-purple-100 rounded-full overflow-hidden flex mt-1.5">
                  <div
                    className="bg-primary h-full rounded-full transition-all duration-300"
                    style={{ width: `${driverSplit}%` }}
                    title={`Driver: ${driverSplit}%, HireD: ${hiredSplit}%`}
                  />
                </div>
              </div>

              {/* 4. Registration & Tier */}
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

            {/* Action Buttons on the Right */}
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

              <button
                type="button"
                aria-label="Edit Profile"
                title="Edit Profile Details"
                onClick={() => onEditCompany(company)}
                className="p-2 text-text-muted hover:text-text rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="Configure Payout Split"
                title="Configure Payout Split & Rates"
                onClick={() => onConfigCommission(company)}
                className="p-2 text-text-muted hover:text-primary rounded-xl hover:bg-purple-50 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label={isActive ? 'Suspend Account' : 'Reactivate Account'}
                title={isActive ? 'Suspend Account' : 'Reactivate Account'}
                onClick={() => onToggleStatus(company, isActive ? 'SUSPENDED' : 'ACTIVE')}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-text-muted hover:text-rose-600 hover:bg-rose-50'
                    : 'text-text-muted hover:text-emerald-600 hover:bg-emerald-50'
                }`}
              >
                {isActive ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
