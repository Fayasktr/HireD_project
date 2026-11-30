import React from 'react'
import { AlertTriangle, CheckCircle2, Star } from 'lucide-react'
import { getTripNotes } from '@/Features/Trips/Utils/TripNotes'
import type { Trip } from '../Types'

interface TripClosureAndRatingCardProps {
  trip: Trip
}

export const TripClosureAndRatingCard: React.FC<TripClosureAndRatingCardProps> = ({ trip }) => {
  const closure = trip.closure
  const concern = trip.concern
  const rating = trip.review?.rating ?? trip.b2cDetail?.customerRating ?? null
  const comment = trip.review?.comment ?? trip.b2cDetail?.customerFeedback ?? null
  const notes = getTripNotes(trip.notes)

  if (!closure && !concern?.reason && rating == null && !notes) {
    return null
  }

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
        Closure, Concerns &amp; Rating
      </h2>

      {closure && (
        <div className="p-3 bg-page rounded-xl border border-border space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-text flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Trip Closure Outcome: {closure.outcome || 'CLOSED'}
            </span>
            {closure.closedBy && (
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-surface border border-border text-text-muted">
                Closed By: {closure.closedBy}
              </span>
            )}
          </div>
          {closure.closureNote && <p className="text-text-muted italic">{closure.closureNote}</p>}
          {closure.closureNotedAt && (
            <p className="text-[10px] font-mono text-text-muted">
              Noted at:{' '}
              {new Date(closure.closureNotedAt).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                dateStyle: 'medium',
                timeStyle: 'short',
                hour12: true,
              })}
            </p>
          )}
        </div>
      )}

      {concern?.reason && (
        <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-1 text-xs">
          <div className="flex items-center justify-between gap-2 font-bold text-rose-900">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-700" />
              Driver Concern ({concern.type || 'INCIDENT'}): {concern.reason.replace(/_/g, ' ')}
            </span>
            {concern.isPending && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 uppercase">
                Pending Review
              </span>
            )}
          </div>
          {concern.description && <p className="text-rose-900">{concern.description}</p>}
        </div>
      )}

      {rating != null && (
        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-2">
            <div className="flex items-center text-amber-500">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= rating ? 'fill-amber-400 text-amber-500' : 'text-gray-300'
                  }`}
                />
              ))}
            </div>
            <span className="font-bold text-amber-900">{rating}.0 / 5.0 Customer Rating</span>
          </div>
          {comment && <p className="text-text italic">"{comment}"</p>}
        </div>
      )}

      {notes && (
        <div className="p-3 bg-page rounded-xl border border-border text-xs space-y-1">
          <span className="text-[10px] font-bold uppercase text-text-muted block">Trip Notes</span>
          <p className="text-text whitespace-pre-wrap wrap-break-word">{notes}</p>
        </div>
      )}
    </div>
  )
}
