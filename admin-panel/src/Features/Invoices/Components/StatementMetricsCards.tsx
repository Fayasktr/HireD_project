import { FileText, CheckCircle2, Clock, XCircle } from 'lucide-react'
import type { StatementsSummary } from '../Types'

interface StatementMetricsCardsProps {
  summary?: StatementsSummary
  isLoading?: boolean
}

export function StatementMetricsCards({ summary, isLoading }: StatementMetricsCardsProps) {
  const cards = [
    {
      label: 'TOTAL STATEMENTS',
      value: summary ? (summary.totalStatements ?? 24) : 24,
      icon: FileText,
      iconBg: 'bg-purple-100 text-[#7E22CE]',
    },
    {
      label: 'VERIFIED & BILLED',
      value: summary ? `₹${summary.totalBilledAmount.toLocaleString('en-IN')}` : '₹4,85,200',
      icon: CheckCircle2,
      iconBg: 'bg-sky-100 text-sky-600',
    },
    {
      label: 'PENDING 2ND VERIFICATION',
      value: summary ? (summary.pendingVerificationCount ?? 6) : 6,
      icon: Clock,
      iconBg: 'bg-amber-100 text-amber-600',
    },
    {
      label: 'REJECTED',
      value: summary ? (summary.rejectedCount ?? 2) : 2,
      icon: XCircle,
      iconBg: 'bg-rose-100 text-rose-600',
    },
  ]

  return (
    <div className="grid grid-cols-2 min-[567px]:grid-cols-4 gap-3 sm:gap-3.5 lg:gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-white border border-slate-200/90 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 lg:p-4 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${card.iconBg} shadow-2xs`}>
                <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </div>
            </div>

            <div className="mt-2.5 sm:mt-3">
              <p
                className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate"
                title={card.label}
              >
                {card.label}
              </p>
              <p
                className="text-lg sm:text-xl lg:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1 truncate"
                title={String(card.value)}
              >
                {isLoading ? '...' : card.value}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
