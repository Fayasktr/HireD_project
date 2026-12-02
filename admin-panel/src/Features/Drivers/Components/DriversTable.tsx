import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DRIVERS } from '@/Lib/Constants'
import { Users, MapPin, ShieldAlert, CheckCircle2, Calendar, Car, MoreHorizontal, Mail, Phone } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import { formatOnboardingDate } from '../Utils/OnboardingReview'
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
    <div
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
      data-testid="drivers-list"
    >
      {drivers.map((driver) => {
        const isSuspended = driver.status === 'SUSPENDED'
        const driverRegions = getDriverRegionNames(driver, availableRegions)
        const fallbackZone = driver.zone || driver.preferredZone || driver.district
        const displayRegions = driverRegions.length > 0 ? driverRegions : fallbackZone ? [fallbackZone] : []
        const remainingRegions = displayRegions.slice(2)
        const remainingRegionNames = remainingRegions.join(', ')

        return (
          <Link
            key={driver.id}
            to={`${DRIVERS}/${driver.id}`}
            state={{ from: `${location.pathname}${location.search}` }}
            aria-label={`${driver.fullName || 'Driver'} (${driver.driverCode})`}
            aria-description={remainingRegionNames ? `More operating regions: ${remainingRegionNames}` : undefined}
            data-testid={`driver-card-${driver.id}`}
            className="group flex flex-col justify-between gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-2xs transition-all duration-150 hover:border-primary/35 hover:shadow-[0_8px_24px_-6px_rgba(111,39,148,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {/* Top Row: Avatar, Code + Status, Name, Contact, and Overflow Indicator */}
            <div className="flex items-start gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-page border border-border flex items-center justify-center shrink-0 transition-colors group-hover:border-primary/30">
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
                  className={`driver-avatar-fallback text-xs font-bold text-text-muted transition-colors group-hover:text-primary ${
                    driver.profileImageUrl ? 'hidden' : 'flex'
                  }`}
                >
                  {(driver.fullName?.trim() || 'DR').slice(0, 2).toUpperCase()}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-text-muted bg-page px-2 py-0.5 rounded-md border border-border">
                      {driver.driverCode}
                    </span>
                    {isSuspended ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-danger-bg text-danger-text border-danger-border uppercase tracking-wider inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Suspended
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-success-bg text-success-text border-success-border uppercase tracking-wider inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    )}
                    {selectedDate && !isSuspended && (
                      <span
                        data-testid={`driver-available-badge-${driver.id}`}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-success-bg text-success-text border-success-border uppercase tracking-wider inline-flex items-center gap-1"
                      >
                        <Calendar className="w-3 h-3" />
                        Available
                      </span>
                    )}
                  </div>

                  <MoreHorizontal
                    aria-hidden="true"
                    className="w-4 h-4 text-text-muted/70 shrink-0 transition-colors group-hover:text-primary"
                  />
                </div>

                <div className="flex items-center gap-1.5 mt-1.5">
                  <div className="font-bold text-text text-sm truncate transition-colors group-hover:text-primary">
                    {driver.fullName || 'Driver'}
                  </div>
                  {driver.isOnline && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Online" />
                  )}
                </div>

                <div className="flex items-center gap-2 text-text-muted text-[11px] mt-1 min-w-0">
                  <span className="inline-flex items-center gap-1 font-mono truncate shrink-0">
                    <Phone className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                    {driver.phone}
                  </span>
                  {driver.email && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 truncate min-w-0">
                        <Mail className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
                        <span className="truncate">{driver.email}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Row: Regions, Trips Count, Joined Date */}
            <div className="pt-3 border-t border-border/70 grid grid-cols-[minmax(0,1.25fr)_auto_auto] items-end gap-2.5 text-xs">
              {/* Regions */}
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted">
                  <MapPin className="w-3 h-3 text-primary/70 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Operating Regions</span>
                  <span>
                    {displayRegions.length > 0
                      ? `${displayRegions.length} ${displayRegions.length === 1 ? 'Region' : 'Regions'}`
                      : 'Region'}
                  </span>
                </span>
                {displayRegions.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1">
                    {displayRegions.slice(0, 2).map((regionName) => (
                      <span
                        key={regionName}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-page text-text border border-border/80 truncate max-w-[110px]"
                      >
                        {regionName}
                      </span>
                    ))}
                    {remainingRegions.length > 0 && (
                      <span
                        title={remainingRegionNames}
                        className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-info-bg/70 text-primary border border-info-border/80 tabular-nums"
                      >
                        +{remainingRegions.length}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-text-muted block">—</span>
                )}
              </div>

              {/* Trips */}
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-text tabular-nums whitespace-nowrap pb-0.5">
                <Car className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                <span className="sr-only">Trips Completed</span>
                <span>{(driver.totalTrips ?? 0).toLocaleString()} Trips</span>
              </div>

              {/* Joined Date */}
              <div className="inline-flex items-start gap-1.5 text-[11px] text-text-muted whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" aria-hidden="true" />
                <div className="leading-tight tabular-nums">
                  <span className="block text-[10px] text-text-muted/80">Joined</span>
                  <span className="font-medium text-text">
                    {driver.createdAt ? formatOnboardingDate(driver.createdAt) : '—'}
                  </span>
                </div>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
