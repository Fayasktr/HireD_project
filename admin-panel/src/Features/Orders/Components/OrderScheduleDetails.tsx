import React from 'react'
import { Calendar } from 'lucide-react'
import { formatTime12h } from '@/Lib/Utils'

interface OrderScheduleDetailsProps {
  createdAt?: string
  scheduledDate?: string
  scheduledTime?: string
}

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    if (!d || isNaN(d.getTime())) return '—'
    const day = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    return `${day}, ${time}`
  } catch {
    return '—'
  }
}

function formatPickupDate(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return '—'
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    const dayStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    return timeStr ? `${dayStr}, ${formatTime12h(timeStr)}` : dayStr
  } catch {
    return dateStr
  }
}

export const OrderScheduleDetails: React.FC<OrderScheduleDetailsProps> = ({
  createdAt,
  scheduledDate,
  scheduledTime,
}) => {
  const requestedText = formatDateTime(createdAt)
  const pickupText = formatPickupDate(scheduledDate, scheduledTime)

  return (
    <div className="flex flex-col min-w-0 space-y-2">
      {/* 1. Requested On */}
      <div className="flex items-start gap-1.5 min-w-0">
        <Calendar className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" />
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider leading-none">
            Requested On
          </span>
          <span className="text-xs text-text font-medium truncate mt-0.5">
            {requestedText}
          </span>
        </div>
      </div>

      {/* 2. Scheduled Pickup */}
      <div className="flex items-start gap-1.5 min-w-0">
        <Calendar className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider leading-none">
            Scheduled Pickup
          </span>
          <span className="text-xs text-text font-semibold truncate mt-0.5">
            {pickupText}
          </span>
        </div>
      </div>
    </div>
  )
}
