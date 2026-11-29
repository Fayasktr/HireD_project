import React from 'react'
import {
  Car,
  Clock,
  CheckCircle2,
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
    <div data-testid="trips-list" className="space-y-4">
      {trips.map((trip) => {
        const isUnassigned = trip.status === 'UNASSIGNED'
        const isStarted = trip.status === 'STARTED'
        const isCompleted = trip.status === 'COMPLETED'

        return (
          <div
            key={trip.id}
            data-testid={`trip-card-${trip.id}`}
            className="w-full bg-surface border border-border rounded-2xl p-5 sm:p-6 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            {/* Grid of Essential Trip Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
              {/* 1. Trip Identifier & Client */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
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
                <span className="text-text-muted text-xs font-mono block mt-0.5">
                  {trip.contactPersonName} • {formatPhoneNumber(trip.contactPersonPhone)}
                </span>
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
                <span className="text-[11px] text-text-muted block mt-1 font-mono">
                  Coordinates: [{trip.pickupLatitude.toFixed(2)}, {trip.pickupLongitude.toFixed(2)}]
                </span>
              </div>

              {/* 3. Assigned Driver & Vehicle */}
              <div>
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
              <div>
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
            <div className="flex items-center justify-end gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border">
              {isUnassigned && (
                <Button
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  Assign Driver
                </Button>
              )}

              {trip.status === 'ASSIGNED' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="text-xs font-semibold border-purple-200 text-primary hover:bg-purple-50 cursor-pointer shadow-xs"
                >
                  <UserCog className="w-3.5 h-3.5 mr-1" />
                  Reassign Driver
                </Button>
              )}

              {(isUnassigned || trip.status === 'ASSIGNED' || trip.status === 'STARTED') && canEditPreStart && onEditTrip && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEditTrip(trip)}
                  aria-label={`Edit trip ${trip.tripCode}`}
                  title={trip.status === 'STARTED' ? 'Edit Active Trip Details' : 'Edit Trip Pre-Start Details'}
                  className="text-xs font-semibold border-border text-text hover:bg-purple-50 hover:text-primary cursor-pointer shadow-xs"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1" />
                  Edit
                </Button>
              )}

              <button
                type="button"
                onClick={() => onSelectTrip(trip)}
                aria-label={`View details for trip ${trip.tripCode}`}
                title="View Trip Details"
                className="w-8 h-8 rounded-xl border border-border bg-surface hover:bg-purple-50 hover:border-purple-300 text-text-muted hover:text-primary flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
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
