import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DRIVERS } from '@/Lib/Constants'
import { Users, ChevronRight, MapPin, ShieldAlert, CheckCircle2, Calendar } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import type { Driver } from '../Types'

interface DriversTableProps {
  drivers: Driver[]
  isLoading: boolean
  selectedDate?: string
  onClearDate?: () => void
}

export const DriversTable: React.FC<DriversTableProps> = ({
  drivers,
  isLoading,
  selectedDate,
  onClearDate,
}) => {
  const location = useLocation()
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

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
        const driverRegions = getDriverRegionNames(driver, availableRegions)
        const remainingRegions = driverRegions.slice(2)
        const remainingRegionNames = remainingRegions.join(', ')

        return (
          <Link
            key={driver.id}
            to={`${DRIVERS}/${driver.id}`}
            state={{ from: `${location.pathname}${location.search}` }}
            aria-label={`${driver.fullName || 'Driver'} (${driver.driverCode})`}
            aria-description={remainingRegionNames ? `More operating regions: ${remainingRegionNames}` : undefined}
            data-testid={`driver-card-${driver.id}`}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl p-5 sm:p-6 transition-all grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-center"
          >
            {/* Column 1 (Left): Profile picture, Name, Status, Email & Phone Number */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-purple-50 border border-purple-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                {driver.profileImageUrl ? (
                  <img
                    src={driver.profileImageUrl}
                    alt={driver.fullName || 'Driver'}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                      const fallback = e.currentTarget.parentElement?.querySelector('.driver-avatar-fallback') as HTMLElement | null
                      if (fallback) fallback.classList.remove('hidden')
                    }}
                  />
                ) : null}
                <span
                  className={`driver-avatar-fallback text-xs font-bold text-primary ${
                    driver.profileImageUrl ? 'hidden' : 'flex'
                  }`}
                >
                  {(driver.fullName?.trim() || 'DR').slice(0, 2).toUpperCase()}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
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

                <div className="flex items-center gap-1.5 mt-1.5">
                  <div className="font-bold text-text text-base truncate">
                    {driver.fullName || 'Driver'}
                  </div>
                  {driver.isOnline && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="Online" />
                  )}
                </div>

                <span className="text-text-muted text-xs font-mono block mt-0.5 truncate">
                  {driver.phone} {driver.email ? `• ${driver.email}` : ''}
                </span>
              </div>
            </div>

            {/* Column 2 (Center): Operating Regions */}
            <div className="md:text-center">
              <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                Operating Regions
              </span>
              <div className="flex items-center md:justify-center gap-1.5 text-text font-semibold text-sm mt-1 flex-wrap">
                <MapPin className="w-4 h-4 text-primary shrink-0" />
                {driverRegions.length > 0 ? (
                  <div className="flex flex-wrap items-center md:justify-center gap-1">
                    {driverRegions.slice(0, 2).map((regionName) => (
                      <span
                        key={regionName}
                        className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-primary border border-purple-200"
                      >
                        {regionName}
                      </span>
                    ))}
                    {remainingRegions.length > 0 && (
                      <span
                        title={remainingRegionNames}
                        className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-primary border border-purple-200"
                      >
                        +{remainingRegions.length}
                      </span>
                    )}
                  </div>
                ) : (
                  <span>{driver.zone || driver.preferredZone || driver.district || '—'}</span>
                )}
              </div>
              {driver.locality && (
                <span className="text-text-muted text-xs block mt-0.5 truncate">
                  {driver.locality}
                </span>
              )}
            </div>

            {/* Column 3 (Right): Trips Completed */}
            <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-border">
              <div className="md:text-right">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Trips Completed
                </span>
                <span className="text-sm font-bold text-text block mt-0.5">
                  {(driver.totalTrips ?? 0).toLocaleString()} Trips
                </span>
              </div>

              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
            </div>
          </Link>
        )
      })}
    </div>
  )
}
