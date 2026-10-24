import { FileCheck2, Clock, CheckCircle2, Send, FileEdit } from 'lucide-react'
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
      sublabel: 'Consolidated freight volume',
      icon: FileCheck2,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    },
    {
      label: 'Pending 2nd Verification',
      value: summary ? summary.pendingVerificationCount : 0,
      sublabel: 'Awaiting secondary approval',
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
    },
    {
      label: 'Verified (Ready to Publish)',
      value: summary ? summary.verifiedCount : 0,
      sublabel: 'Dual verification complete',
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      label: 'Published to Clients',
      value: summary ? summary.publishedCount : 0,
      sublabel: 'Active in B2B partner portal',
      icon: Send,
      color: 'text-blue-600 bg-blue-50 border-blue-200',
    },
    {
      label: 'Draft Statements',
      value: summary ? summary.draftCount : 0,
      sublabel: 'Awaiting initial sign-off',
      icon: FileEdit,
      color: 'text-gray-600 bg-gray-50 border-gray-200',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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
