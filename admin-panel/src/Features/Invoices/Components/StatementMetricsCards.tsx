import { FileCheck2, Clock } from 'lucide-react'
import type { StatementsSummary } from '../Types'

interface StatementMetricsCardsProps {
  summary?: StatementsSummary
  isLoading?: boolean
}

export function StatementMetricsCards({ summary, isLoading }: StatementMetricsCardsProps) {
  const cards = [
    {
      label: 'Verified & Billed',
      value: summary ? `₹${summary.totalBilledAmount.toLocaleString('en-IN')}` : '₹0',
      sublabel: 'Total approved & ready for client billing',
      icon: FileCheck2,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    },
    {
      label: 'Pending 2nd Verification',
      value: summary ? summary.pendingVerificationCount : 0,
      sublabel: 'Awaiting secondary manager sign-off',
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-surface border border-border rounded-2xl p-4.5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                {card.label}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${card.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold text-text tracking-tight">
                {isLoading ? '...' : card.value}
              </span>
              <p className="text-[11px] text-text-muted mt-0.5 truncate">{card.sublabel}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
