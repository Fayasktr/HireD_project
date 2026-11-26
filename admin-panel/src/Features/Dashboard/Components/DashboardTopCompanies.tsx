import React from 'react'
import { Link } from 'react-router-dom'
import { Building2, ArrowRight, CheckCircle2, Clock, ShieldAlert } from 'lucide-react'
import { COMPANIES } from '@/Lib/Constants'
import type { Company } from '@/Features/B2B/Types'

interface DashboardTopCompaniesProps {
  companies: Company[]
}

export const DashboardTopCompanies: React.FC<DashboardTopCompaniesProps> = ({ companies }) => {
  return (
    <div className="p-6 rounded-2xl bg-surface border border-border shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-text">Corporate Client Accounts</h3>
          <p className="text-xs text-text-muted mt-0.5">Top enterprise partner standing & active fleet orders.</p>
        </div>
        <Link
          to={COMPANIES}
          className="text-xs font-semibold text-primary hover:text-primary-hover flex items-center gap-1"
        >
          <span>View All Accounts</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="space-y-3">
        {companies.length === 0 ? (
          <div className="py-8 text-center text-xs text-text-muted">
            No corporate partner accounts available.
          </div>
        ) : (
          companies.map((company) => {
            const isActive = company.status === 'ACTIVE'
            const isInvited = company.status === 'PENDING'
            const statusLabel = isActive ? 'ACTIVE' : isInvited ? 'INVITED' : 'SUSPENDED'

            return (
              <div
                key={company.id}
                className="p-3.5 rounded-xl bg-page/70 border border-border flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-bold text-text truncate block">{company.name}</span>
                    <span className="text-[11px] text-text-muted truncate block">
                      {company.spoc?.email || '—'}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-0.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : isInvited
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {isActive ? (
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    ) : isInvited ? (
                      <Clock className="w-2.5 h-2.5" />
                    ) : (
                      <ShieldAlert className="w-2.5 h-2.5" />
                    )}
                    <span>{statusLabel}</span>
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
