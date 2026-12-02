import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ShieldCheck, UserPlus, Wallet } from 'lucide-react'
import { APPROVALS, COMPANIES, DRIVER_ONBOARDING, INVOICES, ORDERS, PAYROLL, REPORTS, STAFF_ROLES, TRIP_LOGS, TRIPS } from '@/Lib/Constants'
import type { DashboardOverviewResponse } from '../Types'

interface RoleFocusPanelsProps {
  overview?: DashboardOverviewResponse
}

export const RoleFocusPanels: React.FC<RoleFocusPanelsProps> = ({ overview }) => {
  if (!overview) return null
  const { role, summary } = overview
  const isRegionalAdmin = role === STAFF_ROLES.ADMIN

  if (role === STAFF_ROLES.HR && summary.hr) {
    return (
      <section className="bg-surface border border-border rounded-xl p-4 sm:p-5 space-y-3 shadow-(--shadow-card)">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-text">Onboarding &amp; Recruitment Pipeline</h3>
          </div>
          <Link
            to={DRIVER_ONBOARDING}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Driver Leads</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg bg-page px-3 py-2.5">
            <p className="text-[11px] text-text-muted font-medium">Active Leads</p>
            <p className="text-lg font-bold text-text mt-0.5 tabular-nums">{summary.hr.driverLeads}</p>
          </div>
          <div className="rounded-lg bg-page px-3 py-2.5">
            <p className="text-[11px] text-text-muted font-medium">Pending KYC</p>
            <p className="text-lg font-bold text-amber-800 mt-0.5 tabular-nums">{summary.hr.pendingDocVerification}</p>
          </div>
          <div className="rounded-lg bg-page px-3 py-2.5">
            <p className="text-[11px] text-text-muted font-medium">Under Review</p>
            <p className="text-lg font-bold text-primary mt-0.5 tabular-nums">{summary.hr.underReviewLeads}</p>
          </div>
        </div>
      </section>
    )
  }

  if (summary.governance || summary.finance || (isRegionalAdmin && (summary.hr || summary.operations))) {
    return (
      <section className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-(--shadow-card)">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {summary.finance && !isRegionalAdmin ? (
              <Wallet className="w-4 h-4 text-primary" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-primary" />
            )}
            <h3 className="text-sm font-bold text-text">
              {isRegionalAdmin
                ? 'Regional Reviews'
                : role === STAFF_ROLES.ACCOUNTS
                  ? 'Billing & Credit'
                  : 'Pending Reviews'}
            </h3>
          </div>
          {summary.governance && (
            <Link
              to={APPROVALS}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline tabular-nums"
            >
              <span>Approvals Queue ({summary.governance.pendingApprovals})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className={`grid grid-cols-2 ${isRegionalAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} gap-2.5 text-xs`}>
          {summary.governance && (
            <Link
              to={APPROVALS}
              className="text-left rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Pending Approvals</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.governance.pendingApprovals}</p>
            </Link>
          )}

          {summary.governance && role !== STAFF_ROLES.ACCOUNTS && (
            <Link
              to={TRIPS}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Old Trips to Check</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.governance.pendingBackdatedReviews}</p>
            </Link>
          )}

          {role === STAFF_ROLES.ACCOUNTS && (
            <Link
              to={TRIP_LOGS}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Trip Billing Logs</p>
              <p className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                <span>Audit Fares</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </p>
            </Link>
          )}

          {isRegionalAdmin && summary.hr && (
            <Link
              to={DRIVER_ONBOARDING}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Driver Documents to Verify</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.hr.pendingDocVerification}</p>
            </Link>
          )}

          {isRegionalAdmin && summary.operations && (
            <Link
              to={ORDERS}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Orders Held for Credit Review</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.operations.heldCreditOrders}</p>
            </Link>
          )}

          {summary.finance && (
            <Link
              to={INVOICES}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Pending Statements</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.finance.pendingStatements}</p>
            </Link>
          )}

          {summary.finance && (
            <Link
              to={summary.finance.payoutsHeldCount > 0 ? PAYROLL : COMPANIES}
              className="rounded-lg bg-[#FAF9FC] hover:bg-page border border-border/60 px-3 py-2.5 transition-colors flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-medium text-text-muted leading-snug">Payouts Held</p>
              <p className="text-lg font-semibold text-text tabular-nums">{summary.finance.payoutsHeldCount}</p>
            </Link>
          )}
        </div>

        {role === STAFF_ROLES.ACCOUNTS && (
          <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-4 text-xs">
            <Link to={INVOICES} className="font-semibold text-primary hover:underline inline-flex items-center gap-1">
              <span>Invoices &amp; Statements</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link to={PAYROLL} className="font-semibold text-primary hover:underline inline-flex items-center gap-1">
              <span>Driver Payroll</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link to={COMPANIES} className="font-semibold text-primary hover:underline inline-flex items-center gap-1">
              <span>B2B Credit Accounts</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link to={REPORTS} className="font-semibold text-primary hover:underline inline-flex items-center gap-1">
              <span>Financial Reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>
    )
  }

  return null
}
