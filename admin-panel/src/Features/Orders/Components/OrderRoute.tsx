import React from 'react'
import { formatDuration } from '../Utils/OrderFormatters'

interface OrderRouteProps {
  pickupAddress: string
  dropAddress: string
  distanceKm?: number
  etaMinutes?: number
}

function formatAddress(addr?: string): string {
  if (!addr) return '—'
  const parts = addr.split(',')
  if (parts.length >= 2) {
    return `${parts[0].trim()}, ${parts[1].trim()}`
  }
  return parts[0].trim()
}

export const OrderRoute: React.FC<OrderRouteProps> = ({
  pickupAddress,
  dropAddress,
  distanceKm,
  etaMinutes,
}) => {
  const pickupFormatted = formatAddress(pickupAddress)
  const dropFormatted = formatAddress(dropAddress)
  const durationText = formatDuration(etaMinutes)
  const distanceText = distanceKm ? `${distanceKm} km` : ''
  const statsText = [distanceText, durationText].filter(Boolean).join(' • ')

  return (
    <div className="flex flex-col min-w-0">
      <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-1.5 block">
        Trip Route
      </span>

      {/* Two distinct location indicators stacked with connecting visual cues */}
      <div className="space-y-1.5 min-w-0">
        {/* Pickup Location */}
        <div className="flex items-center gap-2 min-w-0 text-xs text-text font-semibold">
          <span className="w-2 h-2 rounded-full bg-[#7E22CE] shrink-0" />
          <span className="truncate" title={pickupAddress}>
            {pickupFormatted}
          </span>
        </div>

        {/* Destination Location */}
        <div className="flex items-center gap-2 min-w-0 text-xs text-text font-semibold">
          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
          <span className="truncate" title={dropAddress}>
            {dropFormatted}
          </span>
        </div>
      </div>

      {statsText && (
        <span className="text-[11px] text-text-muted mt-1.5 font-medium block">
          {statsText}
        </span>
      )}
    </div>
  )
}
