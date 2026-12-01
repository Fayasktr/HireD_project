import React from 'react'
import {
  Gauge,
  Navigation,
  AlertTriangle,
  FileText,
  User,
  Building,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { formatPhoneNumber } from '@/Components/Ui'
import type { DiscrepancyListItem } from '../Types'

interface DiscrepancyHoldsTableProps {
  items: DiscrepancyListItem[]
  isLoading?: boolean
  onSelectTrip: (tripId: string) => void
  onResolve: (item: DiscrepancyListItem) => void
}

export const DiscrepancyHoldsTable: React.FC<DiscrepancyHoldsTableProps> = ({
  items,
  isLoading,
  onSelectTrip,
  onResolve,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="w-full h-36 bg-surface border border-border rounded-2xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="w-full p-12 bg-surface rounded-2xl border border-border text-center text-text-muted space-y-2">
        <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
        <h4 className="text-base font-bold text-text">No Variance Holds</h4>
        <p className="text-xs max-w-md mx-auto">
          All completed trips are within the 10% distance SLA or already reviewed. Clean trips credit automatically to driver payouts (FR-609).
        </p>
      </div>
    )
  }

  return (
    <div data-testid="variance-holds-list" className="space-y-4">
      {items.map((item) => {
        const trip = item.trip
        const discrepancy = item.discrepancyPercent

        return (
          <div
            key={item.id}
            data-testid={`variance-hold-card-${item.tripId}`}
            className="w-full bg-surface border border-amber-200/90 rounded-2xl p-5 sm:p-6 transition-all shadow-2xs hover:border-amber-300 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            {/* 1. Trip & Driver Metadata */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                  {trip.code}
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-amber-100 text-amber-900 border-amber-300 uppercase tracking-wider inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                  Payout Held (&gt; 10% SLA)
                </span>
                {discrepancy != null && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-mono">
                    Variance: +{discrepancy.toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div className="flex items-center gap-1.5 text-text">
                  <Building className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <span className="font-bold truncate">{trip.company || 'Direct Client'}</span>
                </div>
                <div className="flex items-center gap-1.5 text-text">
                  <User className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <span className="font-medium truncate">
                    {trip.driver.user.fullName || trip.driver.driverCode}
                    {trip.driver.user.phone && (
                      <span className="text-text-muted font-mono ml-1">
                        ({formatPhoneNumber(trip.driver.user.phone)})
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Driver explanation quote */}
              {item.driverExplanation ? (
                <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-200/80 text-xs text-amber-950 flex items-start gap-1.5 mt-2">
                  <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span className="italic leading-snug">"{item.driverExplanation}"</span>
                </div>
              ) : (
                <span className="text-[11px] text-text-muted italic block">
                  No driver explanation provided yet.
                </span>
              )}
            </div>

            {/* 2. Physical Odometer vs GPS Comparison */}
            <div className="grid grid-cols-2 gap-2 text-center text-xs shrink-0 w-full lg:w-64 bg-page p-3 rounded-xl border border-border">
              <div>
                <span className="text-[10px] text-text-muted font-medium uppercase block flex items-center justify-center gap-1">
                  <Gauge className="w-3 h-3 text-gray-500" />
                  Odometer
                </span>
                <p className="text-sm font-bold text-text mt-0.5 font-mono">
                  {item.odometerDistanceKm != null ? `${item.odometerDistanceKm.toFixed(1)} km` : '—'}
                </p>
                <span className="text-[10px] text-text-muted block font-mono">
                  {item.startOdometerReading} → {item.endOdometerReading ?? '?'}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-text-muted font-medium uppercase block flex items-center justify-center gap-1">
                  <Navigation className="w-3 h-3 text-gray-500" />
                  GPS Track
                </span>
                <p className="text-sm font-bold text-text mt-0.5 font-mono">
                  {item.gpsDistanceKm != null ? `${item.gpsDistanceKm.toFixed(1)} km` : 'Missing'}
                </p>
                <span className="text-[10px] text-text-muted block">Corridor actual</span>
              </div>
            </div>

            {/* 3. Actions */}
            <div className="flex sm:flex-row lg:flex-col items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSelectTrip(item.tripId)}
                className="w-full text-xs font-semibold flex items-center justify-center gap-1"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>

              <Button
                size="sm"
                onClick={() => onResolve(item)}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs"
              >
                Resolve Variance
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
