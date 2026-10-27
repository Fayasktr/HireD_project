import {
  Activity,
  Layers,
  AlertTriangle,
  Clock,
  Building2,
  Wallet,
  Briefcase,
} from 'lucide-react'
import type { ReportTab } from '../Types'

interface ReportsTabsProps {
  activeTab: ReportTab
  onSelectTab: (tab: ReportTab) => void
}

export function ReportsTabs({ activeTab, onSelectTab }: ReportsTabsProps) {
  const tabs: { id: ReportTab; label: string; icon: typeof Activity; badge?: string }[] = [
    { id: 'FLEET_OVERVIEW', label: 'Fleet Overview', icon: Activity },
    { id: 'ORDERS_CHANNELS', label: 'Order Channels', icon: Layers },
    { id: 'BILLING_ISSUES', label: 'Billing Discrepancies', icon: AlertTriangle, badge: 'Audit' },
    { id: 'DRIVER_DELAYS', label: 'Driver SLA Breaches', icon: Clock },
    { id: 'CLIENT_PERFORMANCE', label: 'Client Performance', icon: Building2 },
    { id: 'DRIVER_PAYOUTS', label: 'Driver Settlements', icon: Wallet },
    { id: 'DRIVER_WORK', label: 'Staff Productivity', icon: Briefcase },
  ]

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-semibold whitespace-nowrap cursor-pointer transition-all border ${
              isActive
                ? 'bg-primary text-white border-primary shadow-xs shadow-primary/20'
                : 'bg-surface text-text-muted border-border hover:text-text hover:bg-page hover:border-border'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-text-muted'}`} />
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
