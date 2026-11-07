import { CreditCard, Users, Receipt, TrendingUp, AlertCircle } from 'lucide-react'
import type { PayrollMetrics } from '../Types'

interface PayrollMetricsCardsProps {
  metrics?: PayrollMetrics
  isLoading?: boolean
}

export function PayrollMetricsCards({ metrics, isLoading }: PayrollMetricsCardsProps) {
  const cards = [
    {
      title: 'Pending Driver Pool',
      value: metrics ? `₹${metrics.totalPendingSettlementAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00',
      subtitle: `${metrics?.pendingDriversCount || 0} drivers awaiting settlement`,
      icon: CreditCard,
      color: 'text-amber-600 bg-amber-500/10',
    },
    {
      title: 'Active Commission Rate',
      value: metrics ? `${metrics.activeCommissionRate}% Driver` : '—',
      subtitle: metrics ? `${100 - metrics.activeCommissionRate}% Company Platform Share` : 'Platform commission split',
      icon: TrendingUp,
      color: 'text-emerald-600 bg-emerald-500/10',
    },
    {
      title: 'Expense Audit Queue',
      value: metrics ? `₹${metrics.pendingExpensesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00',
      subtitle: `${metrics?.pendingExpensesCount || 0} claims awaiting approval`,
      icon: Receipt,
      color: 'text-blue-600 bg-blue-500/10',
    },
    {
      title: 'Disbursed This Month',
      value: metrics ? `₹${metrics.totalDisbursedThisMonth.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00',
      subtitle: 'Verified payments sent to drivers',
      icon: Users,
      color: 'text-indigo-600 bg-indigo-500/10',
    },
  ]

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-2 sm:gap-2.5 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-surface rounded-xl border border-border" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-2 sm:gap-2.5">
      {cards.map((c) => {
        const Icon = c.icon
        return (
          <div
            key={c.title}
            className="bg-surface rounded-xl border border-border p-2.5 sm:p-3 flex flex-col justify-between shadow-2xs hover:shadow-xs transition-shadow"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-xs font-medium text-foreground-muted uppercase tracking-wider truncate">
                {c.title}
              </span>
              <div className={`p-1.5 rounded-lg shrink-0 ${c.color}`}>
                <Icon className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-1.5 sm:mt-2">
              <div className="text-base sm:text-lg font-bold text-foreground font-mono truncate">
                {c.value}
              </div>
              <div className="text-[10px] sm:text-xs text-foreground-muted mt-0.5 flex items-center gap-1 truncate">
                {c.subtitle.includes('pending') && <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />}
                <span className="truncate">{c.subtitle}</span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
