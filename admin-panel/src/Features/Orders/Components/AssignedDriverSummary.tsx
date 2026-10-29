import React from 'react'
import { Star, User } from 'lucide-react'

interface AssignedDriverSummaryProps {
  driverName?: string | null
  rating?: number
  tripsCompleted?: number
  avatarUrl?: string
}

export const AssignedDriverSummary: React.FC<AssignedDriverSummaryProps> = ({
  driverName = 'Rahul Menon',
  rating = 4.8,
  tripsCompleted = 1245,
  avatarUrl,
}) => {
  const name = driverName || 'Assigned Driver'

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {/* Driver Avatar */}
      <div className="relative w-8 h-8 rounded-full overflow-hidden bg-[#FAF5FF] border border-[#E9D5FF] flex items-center justify-center shrink-0">
        {avatarUrl ? (
          <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
        ) : (
          <User className="w-4 h-4 text-[#7E22CE]" />
        )}
      </div>

      {/* Driver details */}
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-bold text-text truncate" title={name}>
          {name}
        </span>
        <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
          <div className="flex items-center text-amber-500 font-semibold gap-0.5">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span>{rating}</span>
            <span className="text-text-muted font-normal">(320)</span>
          </div>
          <span className="text-text-muted">•</span>
          <span className="truncate">{tripsCompleted.toLocaleString()} trips</span>
        </div>
      </div>
    </div>
  )
}

