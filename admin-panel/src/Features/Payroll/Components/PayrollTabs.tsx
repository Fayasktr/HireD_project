import { CreditCard, Receipt, Settings, GitFork, History, CalendarCheck } from 'lucide-react'

export type PayrollTabType =
  | 'settlements'
  | 'monthly-payouts'
  | 'expenses'
  | 'settings'
  | 'split-allocations'
  | 'batches'

interface PayrollTabsProps {
  activeTab: PayrollTabType
  onChange: (tab: PayrollTabType) => void
  pendingSettlementsCount?: number
  pendingExpensesCount?: number
}

export function PayrollTabs({
  activeTab,
  onChange,
  pendingSettlementsCount = 0,
  pendingExpensesCount = 0,
}: PayrollTabsProps) {
  const tabs = [
    {
      id: 'settlements' as const,
      label: 'Driver Settlements',
      icon: CreditCard,
      badge: pendingSettlementsCount > 0 ? pendingSettlementsCount : null,
      badgeColor: 'bg-amber-500/20 text-amber-700',
    },
    {
      id: 'monthly-payouts' as const,
      label: 'Monthly Payouts',
      icon: CalendarCheck,
    },
    {
      id: 'expenses' as const,
      label: 'Expense Audit Queue',
      icon: Receipt,
      badge: pendingExpensesCount > 0 ? pendingExpensesCount : null,
      badgeColor: 'bg-blue-500/20 text-blue-700',
    },
    {
      id: 'settings' as const,
      label: 'Split Rates & Rules',
      icon: Settings,
    },
    {
      id: 'split-allocations' as const,
      label: 'Multi-Driver Splits',
      icon: GitFork,
    },
    {
      id: 'batches' as const,
      label: 'Disbursement Batches',
      icon: History,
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
