import { Link } from 'react-router-dom'
import { ExternalLink, Truck } from 'lucide-react'
import { TRIPS } from '@/Lib/Constants'
import { useStatement } from '../Hooks/UseStatementQueries'
import type { Statement } from '../Types'

interface StatementLineItemsPreviewProps {
  statement: Statement
  onNavigate?: () => void
}

export function StatementLineItemsPreview({
  statement,
  onNavigate,
}: StatementLineItemsPreviewProps) {
  const { data: detailedStatement, isLoading } = useStatement(statement.id)
  const lineItems = detailedStatement?.lineItems ?? statement.lineItems ?? []
  const count = lineItems.length || statement.tripsCount

  return (
    <div className="border border-border rounded-xl overflow-hidden bg-surface">
      <div className="px-3 py-2 bg-page/70 border-b border-border flex items-center justify-between text-xs">
        <span className="font-bold text-text flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-primary" />
          Trip Line Items ({count})
        </span>
        <span className="text-[11px] text-text-muted">Inspect trips before approving</span>
      </div>

      {isLoading && lineItems.length === 0 ? (
        <div className="p-3 space-y-2" role="status" aria-busy="true" aria-label="Loading trip line items">
          <div className="h-4 bg-page rounded animate-pulse w-full" />
          <div className="h-4 bg-page rounded animate-pulse w-5/6" />
        </div>
      ) : lineItems.length === 0 ? (
        <div className="p-3 text-center text-[11px] text-text-muted">
          No individual trip line items available.
        </div>
      ) : (
        <div className="max-h-48 overflow-y-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead className="sticky top-0 bg-page border-b border-border text-[10px] font-semibold text-text-muted uppercase">
              <tr>
                <th className="py-2 px-2.5">Trip</th>
                <th className="py-2 px-2.5">Driver</th>
                <th className="py-2 px-2.5">Amount</th>
                <th className="py-2 px-2.5">Payout</th>
                <th className="py-2 px-2.5">Exp.</th>
                <th className="py-2 px-2.5 text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lineItems.map((item) => (
                <tr key={item.id} className="hover:bg-page/40">
                  <td className="py-2 px-2.5 font-mono font-semibold text-primary">
                    {item.tripCode}
                  </td>
                  <td className="py-2 px-2.5 text-text truncate max-w-[110px]">
                    {item.driverName}
                  </td>
                  <td className="py-2 px-2.5 font-semibold text-text">
                    ₹{item.tripAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 px-2.5 text-emerald-700">
                    ₹{item.driverShare.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 px-2.5 text-amber-700">
                    ₹{(item.expenseAmount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 px-2.5 text-right">
                    <Link
                      to={`${TRIPS}/${item.tripId}`}
                      onClick={onNavigate}
                      aria-label={`Inspect trip ${item.tripCode}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border text-[10px] font-semibold text-primary hover:bg-purple-50 transition-colors"
                    >
                      <span>Inspect</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
