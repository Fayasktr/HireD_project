import React from 'react'
import { Mail, Phone, User } from 'lucide-react'
import { formatPhoneNumber } from '@/Components/Ui'
import type { Trip } from '../Types'

interface TripContactCardProps {
  trip: Trip
}

export const TripContactCard: React.FC<TripContactCardProps> = ({ trip }) => {
  const extraPhones = (trip.additionalPhones || []).filter(Boolean)
  const hasPrimary = Boolean(trip.contactPersonName || trip.contactPersonPhone)
  const hasAdditional = Boolean(trip.contactEmail) || extraPhones.length > 0

  if (!hasPrimary && !hasAdditional) return null

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
      <h2 className="text-xs sm:text-sm font-bold text-text uppercase tracking-wider">
        {trip.category === 'RETURN' ? 'Yard Receiver Contact' : 'Receiver Contact'}
      </h2>

      {hasPrimary && (
        <div className="space-y-1.5 text-xs">
          {trip.contactPersonName && (
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <User className="w-4 h-4 text-primary shrink-0" />
              <span>{trip.contactPersonName}</span>
            </div>
          )}
          {trip.contactPersonPhone && (
            <div className="flex items-center gap-2 text-text-muted font-mono">
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span>{formatPhoneNumber(trip.contactPersonPhone)}</span>
            </div>
          )}
        </div>
      )}

      {hasAdditional && (
        <div className={`space-y-2 text-xs ${hasPrimary ? 'pt-3 border-t border-border/80' : ''}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
            Additional Contact
          </span>
          <div className="space-y-1.5">
            {extraPhones.map((extraPhone) => (
              <div key={extraPhone} className="flex items-center gap-2 text-text-muted font-mono">
                <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{formatPhoneNumber(extraPhone)}</span>
              </div>
            ))}
            {trip.contactEmail && (
              <div className="flex items-center gap-2 text-text-muted break-all">
                <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{trip.contactEmail}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
