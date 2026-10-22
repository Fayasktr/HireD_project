import React from 'react'
import { FileCheck2, Clock, AlertCircle, UserCheck } from 'lucide-react'
import type { DriverOnboardingSummary } from '../Types'

interface DriverOnboardingMetricsCardsProps {
  summary: DriverOnboardingSummary
  activeTab?: string
  onSelectTab?: (tab: string) => void
}

export const DriverOnboardingMetricsCards: React.FC<DriverOnboardingMetricsCardsProps> = ({
  summary,
  activeTab,
  onSelectTab,
}) => {
  const cards = [
    {
      id: 'PENDING_REVIEW',
      label: 'Awaiting Verification',
      count: summary.pendingReview,
      icon: Clock,
      color: 'amber',
      badge: 'Review Ready',
    },
    {
      id: 'CORRECTIONS',
      label: 'Action Required',
      count: summary.correctionsNeeded,
      icon: AlertCircle,
      color: 'rose',
      badge: 'Rejected Docs',
    },
    {
      id: 'PENDING_ONBOARDING',
      label: 'Incomplete Uploads',
      count: summary.pendingOnboarding,
      icon: FileCheck2,
      color: 'indigo',
      badge: 'In Progress',
    },
    {
      id: 'ACTIVE',
      label: 'Activated Drivers',
      count: summary.activatedCount,
      icon: UserCheck,
      color: 'emerald',
      badge: 'Onboarded',
    },
  ]

  const colorStyles: Record<string, { bg: string; text: string; iconBg: string }> = {
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-600', iconBg: 'bg-amber-500/10' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-600', iconBg: 'bg-rose-500/10' },
    indigo: { bg: 'bg-indigo-500/10', text: 'text-indigo-600', iconBg: 'bg-indigo-500/10' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', iconBg: 'bg-emerald-500/10' },
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        const isSelected = activeTab === card.id
        const style = colorStyles[card.color]

        return (
          <div
            key={card.id}
            onClick={() => onSelectTab?.(card.id)}
            className={`p-5 rounded-2xl bg-surface border transition-all cursor-pointer ${
              isSelected
                ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-sm'
                : 'border-border hover:border-gray-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${style.iconBg} ${style.text}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>
                {card.badge}
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-text mt-1">
                {card.count.toLocaleString()}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
