import React from 'react'
import { Clock, RotateCcw, UserPlus } from 'lucide-react'
import type { DriverOnboardingSummary } from '../Types'

interface DriverOnboardingMetricsCardsProps {
  summary?: Partial<DriverOnboardingSummary> | null
}

export const DriverOnboardingMetricsCards: React.FC<DriverOnboardingMetricsCardsProps> = ({ summary }) => {
  const cards = [
    {
      id: 'TOTAL_VERIFICATION_PENDING',
      label: 'Pending Verification',
      count:
        summary?.pending_verification ??
        summary?.totalVerificationPending ??
        summary?.pendingReview ??
        0,
      icon: Clock,
      color: 'amber',
      badge: 'Pending',
    },
    {
      id: 'NEW_ONBOARDINGS',
      label: 'New Onboardings',
      count:
        summary?.on_boardings ??
        summary?.newOnboardings ??
        summary?.pendingOnboarding ??
        summary?.totalOnboarding ??
        0,
      icon: UserPlus,
      color: 'blue',
      badge: 'New',
    },
    {
      id: 'REUPLOAD_PENDING',
      label: 'Re-upload Pending',
      count:
        summary?.['re-uploads'] ??
        summary?.reuploads ??
        summary?.reuploadPending ??
        summary?.correctionsNeeded ??
        0,
      icon: RotateCcw,
      color: 'rose',
      badge: 'Re-upload',
    },
  ]

  const colorStyles: Record<string, { bg: string; text: string; iconBg: string }> = {
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-600', iconBg: 'bg-amber-500/10' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-600', iconBg: 'bg-rose-500/10' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', iconBg: 'bg-emerald-500/10' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-600', iconBg: 'bg-blue-500/10' },
  }

  return (
    <div className="grid grid-cols-2 min-[527px]:grid-cols-3 gap-2 sm:gap-2.5">
      {cards.map((card) => {
        const Icon = card.icon
        const style = colorStyles[card.color]

        return (
          <div
            key={card.id}
            className="p-2 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs select-none flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-1 sm:gap-2">
              <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md flex items-center justify-center shrink-0 ${style.iconBg} ${style.text}`}>
                <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </div>
              <span className={`text-[8px] sm:text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full shrink-0 ${style.bg} ${style.text}`}>
                {card.badge}
              </span>
            </div>

            <div className="mt-1.5 sm:mt-2">
              <p
                className="text-[9px] sm:text-[11px] font-semibold uppercase tracking-normal sm:tracking-wider text-text-muted leading-tight min-h-[1.9rem] sm:min-h-0 flex items-center sm:block"
                title={card.label}
              >
                {card.label}
              </p>
              <p className="text-base sm:text-xl font-bold text-text mt-0.5 sm:mt-1 leading-none">
                {(card.count ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
