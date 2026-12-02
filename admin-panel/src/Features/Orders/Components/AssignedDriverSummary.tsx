import React from 'react'
import { User } from 'lucide-react'

interface AssignedDriverSummaryProps {
  driverName?: string | null
  avatarUrl?: string
}

export const AssignedDriverSummary: React.FC<AssignedDriverSummaryProps> = ({
  driverName = 'Rahul Menon',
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
      </div>
    </div>
  )
}

