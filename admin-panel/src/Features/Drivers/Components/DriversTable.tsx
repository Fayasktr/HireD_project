import React from 'react'
import { Users, ChevronRight, Car, MapPin, Star, ShieldAlert, CheckCircle2, Calendar } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { Driver } from '../Types'

interface DriversTableProps {
  drivers: Driver[]
  isLoading: boolean
  onSelectDriver: (driver: Driver) => void
  selectedDate?: string
  onClearDate?: () => void
}

export const DriversTable: React.FC<DriversTableProps> = ({
  drivers,
  isLoading,
  onSelectDriver,
  selectedDate,
  onClearDate,
}) => {
  if (isLoading) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-text-muted font-medium">Loading driver fleet roster...</p>
      </div>
    )
  }

  if (drivers.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-3">
          {selectedDate ? <Calendar className="w-6 h-6" /> : <Users className="w-6 h-6" />}
        </div>
        <h3 className="text-sm font-bold text-text">
          {selectedDate ? `No drivers available on ${selectedDate}` : 'No fleet drivers found'}
        </h3>
        <p className="text-xs text-text-muted mt-1 max-w-sm">
          {selectedDate
            ? 'All fleet drivers on this date are either off-duty, already dispatched on trips, or inactive.'
            : 'No drivers match the active filters or search parameters.'}
        </p>
        {selectedDate && onClearDate && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onClearDate}
            className="mt-4 text-xs font-semibold cursor-pointer"
          >
            Clear Date Filter
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="drivers-list">
      {drivers.map((driver) => {
        const isSuspended = driver.status === 'SUSPENDED'

        return (
          <div
            key={driver.id}
            data-testid={`driver-card-${driver.id}`}
            className="w-full bg-surface border border-border rounded-2xl p-5 sm:p-6 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            {/* Grid of Essential Driver Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
              {/* 1. Identity & Contact */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                    {driver.driverCode}
                  </span>
                  {isSuspended ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      Suspended
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Active
                    </span>
                  )}
                  {selectedDate && !isSuspended && (
                    <span
                      data-testid={`driver-available-badge-${driver.id}`}
                      className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1"
                    >
                      <Calendar className="w-3 h-3 text-emerald-600" />
                      Available
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 mt-2">
                  <div className="font-bold text-text text-base truncate">
                    {driver.fullName || 'Driver'}
                  </div>
                  {driver.isOnline && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="Online" />
                  )}
                </div>

                <span className="text-text-muted text-xs font-mono block mt-0.5">
                  {driver.phone}
                </span>
              </div>

              {/* 2. Vehicle Specification */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Vehicle Type & Plate
                </span>
                <div className="flex items-center gap-1.5 text-text font-semibold text-sm mt-1">
                  <Car className="w-4 h-4 text-primary shrink-0" />
                  <span>{driver.vehicleType || '—'}</span>
                </div>
                <span className="font-mono text-text-muted text-xs font-medium block mt-0.5">
                  {driver.vehicleNumber || '—'}
                </span>
              </div>

              {/* 3. Operating District & Locality */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Operating Area
                </span>
                <div className="flex items-center gap-1.5 text-text font-semibold text-sm mt-1">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <span>{driver.district || '—'}</span>
                </div>
                <span className="text-text-muted text-xs block mt-0.5">
                  {driver.locality || '—'}
                </span>
              </div>

              {/* 4. Performance & Earnings */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Trips & Earnings
                </span>
                <div className="flex items-center gap-3 mt-1">
                  <div className="flex items-center gap-1 text-amber-600 font-bold text-sm">
                    <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                    <span>{driver.rating !== undefined && driver.rating !== null ? driver.rating.toFixed(1) : '—'}</span>
                  </div>
                  <span className="font-mono font-bold text-text text-sm">
                    ₹{driver.walletBalance?.toLocaleString('en-IN') || '0'}
                  </span>
                </div>
                <span className="text-text-muted text-xs block mt-0.5">
                  {driver.totalTrips || 0} Trips Completed
                </span>
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex items-center justify-end shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSelectDriver(driver)}
                className="text-xs font-semibold hover:bg-purple-50 hover:text-primary hover:border-purple-200 cursor-pointer"
              >
                View Profile
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
