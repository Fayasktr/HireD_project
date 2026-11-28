import React from 'react'
import type { DriverSuggestion } from '@/Features/Orders/Types'
import { getDriverAvailabilityBadgeMeta } from '@/Features/Orders/Utils/CandidateDriverUtils'

const BADGE_CLASSES: Record<'success' | 'warning' | 'danger' | 'default', string> = {
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-100 text-amber-800 border-amber-200',
  danger: 'bg-rose-100 text-rose-800 border-rose-200',
  default: 'bg-gray-100 text-gray-700 border-gray-200',
}

export const CandidateDriverBadge: React.FC<{ driver: DriverSuggestion }> = ({ driver }) => {
  const meta = getDriverAvailabilityBadgeMeta(driver)
  return (
    <span
      className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold whitespace-nowrap ${BADGE_CLASSES[meta.variant]}`}
      title={meta.description}
    >
      {meta.label}
    </span>
  )
}
