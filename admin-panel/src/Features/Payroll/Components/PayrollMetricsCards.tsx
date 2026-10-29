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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-surface rounded-xl border border-border" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const Icon = c.icon
        return (
          <div
            key={c.title}
            className="bg-surface rounded-2xl border border-border p-5 flex flex-col justify-between shadow-2xs hover:shadow-xs transition-shadow"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {c.title}
              </span>
              <div className={`p-2 rounded-lg ${c.color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-bold text-foreground font-mono">
                {c.value}
              </div>
              <div className="text-xs text-foreground-muted mt-1 flex items-center gap-1">
                {c.subtitle.includes('pending') && <AlertCircle className="w-3 h-3 text-amber-500" />}
                {c.subtitle}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
