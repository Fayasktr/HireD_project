import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ShieldCheck, UserPlus, Wallet } from 'lucide-react'
import { COMPANIES, DRIVER_ONBOARDING, INVOICES, PAYROLL, TRIPS } from '@/Lib/Constants'
import type { DashboardOverviewResponse } from '../Types'

interface RoleFocusPanelsProps {
  overview?: DashboardOverviewResponse
  onOpenApprovals: () => void
}

export const RoleFocusPanels: React.FC<RoleFocusPanelsProps> = ({ overview, onOpenApprovals }) => {
  if (!overview) return null
  const { role, summary } = overview

  if (role === 'HR' && summary.hr) {
    return (
      <section className="bg-surface border border-border rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-text">Onboarding &amp; Recruitment Pipeline</h3>
          </div>
          <Link
            to={DRIVER_ONBOARDING}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Open Driver Leads</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-border bg-page p-3">
            <p className="text-text-muted font-medium">Total Active Leads</p>
            <p className="text-lg font-bold text-text mt-1">{summary.hr.driverLeads}</p>
          </div>
          <div className="rounded-xl border border-border bg-page p-3">
            <p className="text-text-muted font-medium">Pending KYC Verification</p>
            <p className="text-lg font-bold text-amber-800 mt-1">{summary.hr.pendingDocVerification}</p>
          </div>
          <div className="rounded-xl border border-border bg-page p-3">
            <p className="text-text-muted font-medium">Submitted / Under Review</p>
            <p className="text-lg font-bold text-primary mt-1">{summary.hr.underReviewLeads}</p>
          </div>
        </div>
      </section>
    )
  }

  if (summary.governance || summary.finance) {
    return (
      <section className="bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {summary.finance ? (
              <Wallet className="w-4 h-4 text-primary" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-primary" />
            )}
            <h3 className="text-sm font-bold text-text">
              {role === 'ACCOUNTS' ? 'Billing & Credit Controls' : 'Governance & Financial Oversight'}
            </h3>
          </div>
          {summary.governance && (
            <button
              type="button"
              onClick={onOpenApprovals}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              <span>Approvals Queue ({summary.governance.pendingApprovals})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {summary.governance && (
            <button
              type="button"
              onClick={onOpenApprovals}
              className="text-left rounded-xl border border-border bg-page hover:border-primary/40 p-3 transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-semibold text-text-muted">Pending Approvals</p>
              <p className="text-lg font-bold text-text mt-1">{summary.governance.pendingApprovals}</p>
              <p className="text-[10px] text-text-muted mt-0.5">Maker-checker queue</p>
            </button>
          )}

          {summary.governance && (
            <Link
              to={TRIPS}
              className="rounded-xl border border-border bg-page hover:border-primary/40 p-3 transition-colors"
            >
              <p className="text-[11px] font-semibold text-text-muted">Backdated Reviews</p>
              <p className="text-lg font-bold text-text mt-1">{summary.governance.pendingBackdatedReviews}</p>
              <p className="text-[10px] text-text-muted mt-0.5">Awaiting 2nd reviewer</p>
            </Link>
          )}

          {summary.finance && (
            <Link
              to={INVOICES}
              className="rounded-xl border border-border bg-page hover:border-primary/40 p-3 transition-colors"
            >
              <p className="text-[11px] font-semibold text-text-muted">Pending Statements</p>
              <p className="text-lg font-bold text-text mt-1">{summary.finance.pendingStatements}</p>
              <p className="text-[10px] text-text-muted mt-0.5">
                {summary.finance.unbilledB2cTrips} unbilled B2C
              </p>
            </Link>
          )}

          {summary.finance && (
            <Link
              to={summary.finance.payoutsHeldCount > 0 ? PAYROLL : COMPANIES}
              className="rounded-xl border border-border bg-page hover:border-primary/40 p-3 transition-colors"
            >
              <p className="text-[11px] font-semibold text-text-muted">Payouts Held / Credit</p>
              <p className="text-lg font-bold text-text mt-1">{summary.finance.payoutsHeldCount}</p>
              <p className="text-[10px] text-text-muted mt-0.5">
                {summary.finance.creditExceededCompanies + summary.finance.creditWarningCompanies} credit alerts
              </p>
            </Link>
          )}
        </div>
      </section>
    )
  }

  return null
}
