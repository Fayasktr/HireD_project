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
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-text-muted">
                <th className="py-2 pr-3">Statement</th>
                <th className="py-2 px-3">Company</th>
                <th className="py-2 px-3">Month</th>
                <th className="py-2 px-3">Trips</th>
                {canViewPrices && <th className="py-2 px-3">Total Amount</th>}
                <th className="py-2 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {statements.map((stmt) => (
                <tr key={stmt.id} className="hover:bg-surface-muted/30 transition-colors">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-primary whitespace-nowrap">
                    {stmt.statementNumber}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-text">{stmt.companyName}</td>
                  <td className="py-2.5 px-3 text-text-muted whitespace-nowrap">{stmt.month}</td>
                  <td className="py-2.5 px-3 text-text-muted">{stmt.tripsCount}</td>
                  {canViewPrices && (
                    <td className="py-2.5 px-3 font-semibold text-text whitespace-nowrap">
                      {formatInr(stmt.totalTripAmount)}
                    </td>
                  )}
                  <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted text-text border border-border">
                      {stmt.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
