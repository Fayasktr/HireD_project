import React, { useMemo } from 'react'
import {
  Car,
  Clock,
  CheckCircle2,
  MapPin,
  Navigation,
  UserCheck,
  UserCog,
  Eye,
  Pencil,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { formatPhoneNumber } from '@/Components/Ui'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { canEditPreStartRole } from '../Utils/TripEditPermissions'
import type { Trip } from '../Types'

interface TripsTableProps {
  trips: Trip[]
  isLoading?: boolean
  onSelectTrip: (trip: Trip) => void
  onAssignDriver: (trip: Trip) => void
  onEditTrip?: (trip: Trip) => void
}

export const TripsTable: React.FC<TripsTableProps> = ({
  trips,
  isLoading,
  onSelectTrip,
  onAssignDriver,
  onEditTrip,
}) => {
  const currentAdmin = useAuthStore((s) => s.admin)
  const canEditPreStart = canEditPreStartRole(currentAdmin)
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const regionMap = useMemo(() => {
    const map = new Map<string, { name: string; code?: string }>()
    for (const r of regionsData?.items ?? []) {
      map.set(r.id, { name: r.name, code: r.code })
    }
    return map
  }, [regionsData?.items])
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="w-full h-36 bg-surface border border-border rounded-2xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (trips.length === 0) {
    return (
      <div className="w-full p-12 bg-surface rounded-2xl border border-border text-center text-text-muted space-y-2">
        <Car className="w-10 h-10 mx-auto text-gray-400" />
        <h4 className="text-base font-bold text-text">No trips found</h4>
        <p className="text-xs">Try adjusting your search criteria or create a new trip dispatch.</p>
      </div>
    )
  }

  return (
    <div data-testid="trips-list" className="@container space-y-4">
      {trips.map((trip) => {
        const isUnassigned = trip.status === 'UNASSIGNED'
        const isStarted = trip.status === 'STARTED'
        const isCompleted = trip.status === 'COMPLETED'
        const tripRegion = trip.pickupRegionId ? regionMap.get(trip.pickupRegionId) : undefined

        return (
          <div
            key={trip.id}
            data-testid={`trip-card-${trip.id}`}
            className="grid gap-4 rounded-2xl border border-border bg-surface p-4 @min-[32rem]:p-5 @min-[72rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1.15fr)_minmax(0,0.85fr)_minmax(0,1fr)_16rem] @min-[72rem]:gap-5"
          >
            {/* Grid of Essential Trip Details */}
            <div className="grid gap-4 @min-[32rem]:grid-cols-2 @min-[72rem]:contents">
              {/* 1. Trip Identifier & Client */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                    {trip.tripCode}
                  </span>

                  {trip.entityType === 'B2C' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300 uppercase tracking-wider">
                      B2C {trip.b2cType === 'ROUND_TRIP' ? '• Round Trip' : '• One Way'}
                    </span>
                  ) : trip.category ? (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                        trip.category === 'RETURN'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : trip.category === 'VEHICLE_CHANGE'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : trip.category === 'OTHER_WORKS'
                              ? 'bg-teal-50 text-teal-700 border-teal-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {trip.category === 'VEHICLE_CHANGE'
                        ? 'Veh. Change'
                        : trip.category === 'OTHER_WORKS'
                          ? 'Other Works'
                          : trip.category}
                    </span>
                  ) : null}

                  {trip.isBackdated && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 uppercase tracking-wider">
                      Offline
                    </span>
                  )}

                  {trip.isDashboardDelayed && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Delayed
                    </span>
                  )}

                  {isUnassigned ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-700 border-amber-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Unassigned
                    </span>
                  ) : isStarted ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <Navigation className="w-3 h-3 animate-pulse" />
                      Active
                    </span>
                  ) : isCompleted ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-gray-100 text-gray-700 border-gray-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Completed
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-purple-50 text-primary border-purple-200 uppercase tracking-wider inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Assigned
                    </span>
                  )}
                </div>

                <div className="font-bold text-text text-base truncate mt-2">
                  {trip.clientName}
                </div>
                <span className="text-text-muted text-xs font-mono block mt-0.5 wrap-anywhere">
                  {trip.contactPersonName} • {formatPhoneNumber(trip.contactPersonPhone)}
                </span>
                {tripRegion && (
                  <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-md bg-page border border-border text-[10px] font-semibold text-text-muted">
                    <MapPin className="w-3 h-3 text-primary shrink-0" />
                    {tripRegion.name}
                    {tripRegion.code ? ` (${tripRegion.code})` : ''}
                  </span>
                )}
              </div>

              {/* 2. Pickup & Drop Locations */}
              <div className="min-w-0 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-text font-medium truncate" title={trip.pickupAddress}>
                      {trip.pickupAddress}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    <span className="text-text font-medium truncate" title={trip.dropAddress}>
                      {trip.dropAddress}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Assigned Driver & Vehicle */}
              <div className="min-w-0 wrap-anywhere">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Assigned Driver
                </span>
                {trip.driverId ? (
                  <div className="mt-1">
                    <div className="flex items-center gap-1.5 text-text font-bold text-sm">
                      <UserCheck className="w-4 h-4 text-primary shrink-0" />
                      <span className="truncate">{trip.driverName}</span>
                    </div>
                    <span className="font-mono text-text-muted text-xs block mt-0.5">
                      {trip.driverVehicleNumber || trip.vehicleNumber || trip.vehicleName || trip.vehicleType}
                    </span>
                  </div>
                ) : (
                  <div className="mt-1">
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 inline-block">
                      Awaiting Driver
                    </span>
                    <span className="text-text-muted text-[11px] block mt-0.5">
                      Req: {trip.vehicleName ? `${trip.vehicleName} (${trip.vehicleType})` : trip.vehicleType}
                    </span>
                  </div>
                )}
              </div>

              {/* 4. Fare & Commercials */}
              <div className="min-w-0 wrap-anywhere">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Agreed Fare & Payout
                </span>
                <div className="text-base font-bold text-text mt-1 font-mono">
                  <MaskedAmount amount={trip.tripAmount} showLockIcon />
                </div>
                <span className="text-text-muted text-xs block mt-0.5">
                  Driver Payout: <strong className="text-emerald-700"><MaskedAmount amount={trip.outsourcedAmount ?? trip.driverShareAmount} /></strong>
                </span>
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 self-center border-t border-border pt-3 @min-[72rem]:border-t-0 @min-[72rem]:pt-0">
              {isUnassigned && (
                <Button
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="h-8 whitespace-nowrap bg-primary hover:bg-primary-dark text-white font-semibold"
                >
                  Assign Driver
                </Button>
              )}

              {trip.status === 'ASSIGNED' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="h-8 whitespace-nowrap font-semibold border-purple-200 text-primary hover:bg-purple-50"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  Reassign Driver
                </Button>
              )}

              {(trip.isEditable ?? trip.status === 'ASSIGNED') && canEditPreStart && onEditTrip && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEditTrip(trip)}
                  aria-label={`Edit trip ${trip.tripCode}`}
                  title="Edit Trip Pre-Start Details"
                  className="h-8 font-semibold hover:bg-purple-50 hover:text-primary"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </Button>
              )}

              <button
                type="button"
                onClick={() => onSelectTrip(trip)}
                aria-label={`View details for trip ${trip.tripCode}`}
                title="View Trip Details"
                className="size-8 shrink-0 rounded-xl border border-border bg-surface hover:bg-purple-50 hover:border-purple-300 text-text-muted hover:text-primary flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
              >
                <Eye className="w-4 h-4" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
