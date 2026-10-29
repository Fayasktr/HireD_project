import React from 'react'

interface OrderRouteProps {
  pickupAddress: string
  dropAddress: string
  distanceKm?: number
  etaMinutes?: number
}

function formatDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return ''
  if (minutes < 60) return `~${minutes} mins`
  const hours = Math.floor(minutes / 60)
  const remainingMins = minutes % 60
  return remainingMins > 0 ? `~${hours}h ${remainingMins}m` : `~${hours}h`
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
