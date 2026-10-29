import { FileText, CheckCircle2, Clock, XCircle, ArrowUpRight } from 'lucide-react'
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
      trend: summary?.growthRate || '+12%',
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon
        return (
          <div
            key={idx}
            className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg} shadow-2xs`}>
                <Icon className="w-5 h-5" />
              </div>
              {card.trend && (
                <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 shadow-2xs">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{card.trend}</span>
                </span>
              )}
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {card.label}
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                {isLoading ? '...' : card.value}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
