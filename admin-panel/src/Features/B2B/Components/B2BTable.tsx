import React, { useEffect, useRef, useState } from 'react'
import {
  Building2,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  Clock,
  IndianRupee,
  Mail,
  Phone,
  Calendar,
  User,
  MoreHorizontal,
} from 'lucide-react'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

interface B2BTableProps {
  companies: Company[]
  isLoading: boolean
  canManageCompanies?: boolean
  canViewPriceChart?: boolean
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
  canViewPriceChart = true,
  onSelectCompany,
  onEditCompany,
  onConfigurePriceChart,
  onToggleStatus,
}) => {
  const [openMenuCompanyId, setOpenMenuCompanyId] = useState<string | null>(null)
  const menuContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!openMenuCompanyId) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuCompanyId(null)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuCompanyId(null)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [openMenuCompanyId])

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
    <div
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
      data-testid="company-list"
    >
      {companies.map((company) => {
        const isActive = company.status === 'ACTIVE'
        const isPending = company.status === 'PENDING'
        const isSuspended = company.status === 'SUSPENDED'

        const badgeClass = isActive
          ? 'bg-success-bg text-success-text border-success-border'
          : isPending
            ? 'bg-warning-bg text-warning-text border-warning-border'
            : 'bg-danger-bg text-danger-text border-danger-border'
        const badgeLabel = isActive ? 'Active' : isPending ? 'Invited' : 'Suspended'
        const StatusIcon = isActive ? CheckCircle2 : isPending ? Clock : ShieldAlert
        // const initials = (company.name?.trim() || 'CO').slice(0, 2).toUpperCase()

        return (
          <div
            key={company.id}
            data-testid={`company-card-${company.id}`}
            onClick={() => onSelectCompany(company)}
            className="group flex flex-col justify-between gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-2xs transition-all duration-150 hover:border-primary/35 hover:shadow-[0_8px_24px_-6px_rgba(111,39,148,0.08)] cursor-pointer"
          >
            {/* Top Row: Company Name (left) & Status Pill (right) */}
            <div className="flex items-center justify-between gap-3 min-w-0">
              {/* <div className="w-11 h-11 rounded-xl bg-page border border-border flex items-center justify-center shrink-0 text-xs font-bold text-text-muted transition-colors group-hover:border-primary/30 group-hover:text-primary">
                {initials}
              </div> */}

              <div className="font-bold text-text text-sm truncate transition-colors group-hover:text-primary min-w-0">
                {company.name}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shadow-2xs shrink-0 ${badgeClass}`}
                >
                  <StatusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{badgeLabel}</span>
                </span>
                {/* <span className="text-[10px] font-semibold text-text-muted bg-page px-2 py-0.5 rounded-md border border-border">
                  Corporate Enterprise
                </span> */}
              </div>
            </div>

            {/* Middle Block: SPOC Contact Details */}
            <div className="rounded-xl bg-page/70 border border-border/70 p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">
                  Contact Person
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-text truncate">
                  <User className="w-3 h-3 text-text-muted shrink-0" aria-hidden="true" />
                  <span className="truncate">{company.spoc?.name || 'Unassigned'}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-text-muted text-[11px] min-w-0">
                <span className="inline-flex items-center gap-1 font-mono shrink-0">
                  <Phone className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                  {company.spoc?.phone || '—'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 truncate min-w-0">
                  <Mail className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                  <span className="truncate">{company.spoc?.email || '—'}</span>
                </span>
              </div>
            </div>

            {/* Bottom Row: Joined Date & Actions */}
            <div
              className="pt-3 border-t border-border/70 flex items-center justify-between gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="inline-flex items-center gap-1.5 text-[11px] text-text-muted whitespace-nowrap tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                <span>Joined {formatDate(company.createdAt)}</span>
              </div>

              <div
                ref={openMenuCompanyId === company.id ? menuContainerRef : undefined}
                className="relative flex items-center gap-1.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onSelectCompany(company)}
                  className="px-3 py-1.5 text-xs font-semibold text-text bg-white border border-border rounded-lg hover:bg-gray-50 hover:border-gray-300 shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
                >
                  View
                </button>

                {(canManageCompanies || canViewPriceChart) && (
                  <>
                    <button
                      type="button"
                      aria-label={`Actions for ${company.name}`}
                      aria-haspopup="menu"
                      aria-expanded={openMenuCompanyId === company.id}
                      onClick={() =>
                        setOpenMenuCompanyId((prev) => (prev === company.id ? null : company.id))
                      }
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        openMenuCompanyId === company.id
                          ? 'border-primary/40 bg-info-bg text-primary'
                          : 'border-border bg-white text-text-muted hover:text-text hover:bg-page'
                      }`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openMenuCompanyId === company.id && (
                      <div
                        role="menu"
                        aria-label={`${company.name} actions`}
                        className="absolute right-0 bottom-full mb-1.5 w-48 rounded-xl border border-border bg-surface shadow-lg py-1.5 z-30 text-xs"
                      >
                        {canManageCompanies && (
                          <button
                            type="button"
                            role="menuitem"
                            aria-label="Edit Profile"
                            onClick={() => {
                              setOpenMenuCompanyId(null)
                              onEditCompany(company)
                            }}
                            className="w-full px-3 py-2 text-left font-medium text-text hover:bg-page flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-text-muted shrink-0" />
                            <span>Edit Company</span>
                          </button>
                        )}

                        {canViewPriceChart && (
                          <button
                            type="button"
                            role="menuitem"
                            aria-label={`Rate Chart - ${company.name}`}
                            onClick={() => {
                              setOpenMenuCompanyId(null)
                              onConfigurePriceChart?.(company)
                            }}
                            className="w-full px-3 py-2 text-left font-medium text-text hover:bg-page flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <IndianRupee className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>Rate Chart</span>
                          </button>
                        )}

                        {canManageCompanies && (
                          <>
                            <div className="my-1 border-t border-border/70" />
                            <button
                              type="button"
                              role="menuitem"
                              aria-label={isSuspended ? 'Reactivate Account' : 'Suspend Account'}
                              onClick={() => {
                                setOpenMenuCompanyId(null)
                                onToggleStatus(company, isSuspended ? 'ACTIVE' : 'SUSPENDED')
                              }}
                              className={`w-full px-3 py-2 text-left font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                                isSuspended
                                  ? 'text-success-text hover:bg-success-bg/70'
                                  : 'text-danger-text hover:bg-danger-bg/70'
                              }`}
                            >
                              {isSuspended ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Reactivate Account</span>
                                </>
                              ) : (
                                <>
                                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                  <span>Suspend Account</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
