import React from 'react'
import { Clock, Wallet } from 'lucide-react'
import type { DriverPayoutEstimateSummary } from '@/Features/Orders/Types'

interface DriverPayoutPreviewCardProps {
  estimate: DriverPayoutEstimateSummary | null | undefined
  isLoading?: boolean
}

function formatDriverType(driverType: DriverPayoutEstimateSummary['driverType'], percent: number | null): string {
  if (driverType === 'SALARIED') {
    return `Salaried (${percent ?? 25}% of chart)`
  }
  if (driverType === 'OUTSOURCED') {
    return 'Outsourced'
  }
  return 'Commission'
}

export const DriverPayoutPreviewCard: React.FC<DriverPayoutPreviewCardProps> = ({
  estimate,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl animate-pulse">
        <div className="h-3.5 w-44 bg-indigo-200/70 rounded" />
        <div className="h-3 w-64 bg-indigo-100 rounded mt-2" />
      </div>
    )
  }

  if (!estimate) return null

  const isAfter8Pm = estimate.isAfterEightPm

  return (
    <div
      data-testid="driver-payout-preview"
      className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-1.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-indigo-950 flex items-center gap-1.5">
          <Wallet className="w-3.5 h-3.5 text-indigo-600" />
          Estimated Driver Payout
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isAfter8Pm
              ? 'bg-amber-100 text-amber-900 border border-amber-300'
              : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
          }`}
        >
          <Clock className="w-3 h-3" />
          {isAfter8Pm ? 'After 8 PM (8 PM – 6 AM IST)' : 'Standard (6 AM – 8 PM IST)'}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2 pt-0.5">
        <span className="text-indigo-900">
          {estimate.driverName} • {formatDriverType(estimate.driverType, estimate.applicablePercent)}
        </span>
        {estimate.requiresManualShare ? (
          <span className="font-semibold text-amber-800">Manual share required</span>
        ) : estimate.estimatedPayout !== null ? (
          <span className="text-sm font-bold text-indigo-950">
            ₹{estimate.estimatedPayout.toLocaleString('en-IN')}
          </span>
        ) : (
          <span className="text-text-muted font-medium">No matching payout band</span>
        )}
      </div>

      <p className="text-[11px] text-indigo-800/80 leading-snug">
        Rate uses trip start time in IST. Client billing has no night surcharge.
      </p>
    </div>
  )
}
