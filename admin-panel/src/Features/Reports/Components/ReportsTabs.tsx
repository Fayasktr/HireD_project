import { TrendingUp, Building2, Wallet, AlertTriangle } from 'lucide-react'
import type { ReportTab } from '../Types'

interface ReportsTabsProps {
  activeTab: ReportTab
  allowedTabs?: ReportTab[]
  onSelectTab: (tab: ReportTab) => void
}

export function ReportsTabs({ activeTab, allowedTabs, onSelectTab }: ReportsTabsProps) {
  const allTabs: { id: ReportTab; label: string; icon: typeof TrendingUp }[] = [
    { id: 'REVENUE_OVERVIEW', label: 'Revenue & Margin', icon: TrendingUp },
    { id: 'CLIENT_PERFORMANCE', label: 'Client Revenue', icon: Building2 },
    { id: 'DRIVER_PAYOUTS', label: 'Driver Payouts', icon: Wallet },
    { id: 'BILLING_ISSUES', label: 'Billing Audit', icon: AlertTriangle },
  ]

  const tabs = allowedTabs ? allTabs.filter((t) => allowedTabs.includes(t.id)) : allTabs

  return (
    <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 w-full sm:w-auto text-xs">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap cursor-pointer transition-all border ${
              isActive
                ? 'bg-primary text-white border-primary shadow-xs shadow-primary/20'
                : 'bg-surface text-text-muted border-border hover:text-text hover:bg-page'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-text-muted'}`} />
            <span className="truncate">{tab.label}</span>
          </button>
        )
      })}
    </div>
  )
}
