import { Receipt, CalendarCheck, Route } from 'lucide-react'

export type PayrollTabType =
  | 'monthly-payouts'
  | 'driver-rate-chart'
  | 'expenses'

interface PayrollTabsProps {
  activeTab: PayrollTabType
  onChange: (tab: PayrollTabType) => void
  pendingExpensesCount?: number
}

export function PayrollTabs({
  activeTab,
  onChange,
  pendingExpensesCount = 0,
}: PayrollTabsProps) {
  const tabs = [
    {
      id: 'monthly-payouts' as const,
      label: 'Monthly Payouts',
      icon: CalendarCheck,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'driver-rate-chart' as const,
      label: 'Driver Rate Chart',
      icon: Route,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'expenses' as const,
      label: 'Expense Audit Queue',
      icon: Receipt,
      badge: pendingExpensesCount > 0 ? pendingExpensesCount : null,
      badgeColor: 'bg-blue-500/20 text-blue-700',
    },
  ]

  return (
    <div className="flex border-b border-border space-x-1 overflow-x-auto select-none">
      {tabs.map((t) => {
        const Icon = t.icon
        const isActive = activeTab === t.id
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
              isActive
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-foreground-muted hover:text-foreground hover:border-border'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{t.label}</span>
            {t.badge !== null && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${t.badgeColor}`}
              >
                {t.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
