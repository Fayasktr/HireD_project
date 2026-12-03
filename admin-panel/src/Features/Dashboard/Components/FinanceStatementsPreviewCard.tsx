import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, FileText, RefreshCw } from 'lucide-react'
import { INVOICES } from '@/Lib/Constants'
import { useStatements } from '@/Features/Invoices/Hooks/UseStatementQueries'

interface FinanceStatementsPreviewCardProps {
  canViewPrices: boolean
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export const FinanceStatementsPreviewCard: React.FC<FinanceStatementsPreviewCardProps> = ({
  canViewPrices,
}) => {
  const { data, isLoading, isError, refetch } = useStatements({ limit: 6 })
  const statements = data?.statements ?? []

  return (
    <section
      aria-labelledby="finance-statements-heading"
      className="bg-surface border border-border rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          <h3 id="finance-statements-heading" className="text-sm font-bold text-text">
            Recent Billing Statements
          </h3>
        </div>
        <Link
          to={INVOICES}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span>Open Invoices Desk</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 rounded-xl bg-slate-100 border border-border" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3">
          <span className="text-xs text-red-800 font-medium">Failed to load billing statements.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      ) : statements.length === 0 ? (
        <div className="py-6 text-center text-xs text-text-muted">
          No statements generated yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {statements.map((stmt) => (
            <div
              key={stmt.id}
              className="rounded-xl border border-border bg-page/40 p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-primary truncate">
                    {stmt.statementNumber}
                  </p>
                  <p className="text-xs font-semibold text-text mt-0.5 truncate">
                    {stmt.companyName}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface text-text border border-border shrink-0">
                  {stmt.status.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted pt-1 border-t border-border/60">
                <span>
                  {stmt.month} ({stmt.tripsCount} trips)
                </span>
                {canViewPrices && (
                  <span className="font-bold text-text tabular-nums">
                    {formatInr(stmt.totalTripAmount)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
