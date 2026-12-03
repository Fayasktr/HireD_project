import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  MapPin,
  Car,
  IndianRupee,
  ShieldAlert,
  Pencil,
  Gauge,
  History,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Drawer } from '@/Components/Ui/Drawer'
import { TRIPS } from '@/Lib/Constants'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { formatPhoneNumber } from '@/Components/Ui'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { TripB2CDetailsCard } from './TripB2CDetailsCard'
import { TripCategoryDetailsCard } from './TripCategoryDetailsCard'
import { TripContactCard } from './TripContactCard'
import { EditPreStartTripModal } from './EditPreStartTripModal'
import { EditTripAmountModal } from './EditTripAmountModal'
import { TripOdometerVerificationCard } from './TripOdometerVerificationCard'
import { TripOrderLink } from './TripOrderLink'
import { TripActivityTimeline } from '@/Features/TripLogs/Components/TripActivityTimeline'
import { canEditPreStartRole, canEditTripAmountRole } from '../Utils/TripEditPermissions'
import type { Trip } from '../Types'

interface TripDetailDrawerProps {
  trip: Trip | null
  isOpen: boolean
  initialTab?: 'details' | 'logs'
  onClose: () => void
  onAssignDriver: (trip: Trip) => void
}

export const TripDetailDrawer: React.FC<TripDetailDrawerProps> = ({
  trip,
  isOpen,
  initialTab = 'details',
  onClose,
  onAssignDriver,
}) => {
  const currentAdmin = useAuthStore((s) => s.admin)
  const { can } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const tripRegion = trip?.pickupRegionId
    ? regionsData?.items?.find((r) => r.id === trip.pickupRegionId)
    : undefined

  const [activeTab, setActiveTab] = useState<'details' | 'logs'>(initialTab)
  const [prevDrawerKey, setPrevDrawerKey] = useState(`${isOpen}-${initialTab}-${trip?.id ?? ''}`)
  const [isEditPreStartOpen, setIsEditPreStartOpen] = useState(false)
  const [isEditAmountOpen, setIsEditAmountOpen] = useState(false)

  const currentDrawerKey = `${isOpen}-${initialTab}-${trip?.id ?? ''}`
  if (prevDrawerKey !== currentDrawerKey) {
    setPrevDrawerKey(currentDrawerKey)
    if (isOpen) {
      setActiveTab(initialTab)
    }
  }

  if (!isOpen || !trip) return null

  const isOutsourced = trip.driverType === 'OUTSOURCED' || trip.appliedDriverType === 'OUTSOURCED'
  const canEditPreStart = canEditPreStartRole(currentAdmin)
  const canEditTripAmount = canEditTripAmountRole(currentAdmin) && canViewPrices
  const canAssignDriver = can('trips:manage')

  const statusStyles: Record<string, string> = {
    UNASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
    ASSIGNED: 'bg-indigo-50 text-primary border-purple-200',
    STARTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    COMPLETED: 'bg-gray-100 text-gray-700 border-gray-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  }

  return (
    <>
      <Drawer
        isOpen={isOpen && Boolean(trip)}
        onClose={onClose}
        ariaLabel={`Trip ${trip.tripCode}`}
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border bg-surface shrink-0 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                  {trip.tripCode}
                </span>
                <TripOrderLink trip={trip} canViewOrders={can('orders:view')} />
              {trip.entityType === 'B2C' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300 uppercase tracking-wider">
                  B2C Retail
                </span>
              )}
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                    statusStyles[trip.status] || 'bg-gray-100 text-gray-600 border-gray-200'
                  }`}
                >
                  {trip.status}
                </span>
              </div>
              <h2 className="text-xl font-bold text-text mt-2">{trip.clientName}</h2>
              <p className="text-xs text-text-muted mt-0.5 font-mono">
                Contact: {trip.contactPersonName} • {formatPhoneNumber(trip.contactPersonPhone)}
              </p>
              {tripRegion && (
                <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-md bg-page border border-border text-[11px] font-semibold text-text-muted">
                  <MapPin className="w-3 h-3 text-primary shrink-0" />
                  {tripRegion.name}
                </span>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-2 text-text-muted hover:text-text hover:bg-page rounded-xl transition-colors cursor-pointer"
              title="Close Drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-page p-1 rounded-xl border border-border w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'details'
                  ? 'bg-surface text-text shadow-2xs border border-border'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'logs'
                  ? 'bg-surface text-primary shadow-2xs border border-border'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Activity Log
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'logs' ? (
            <TripActivityTimeline tripId={trip.id} />
          ) : (
            <>
          {/* B2C Retail Trip Details & Actions (FR-805, FR-807, FR-1201) */}
          {(trip.entityType === 'B2C' || trip.b2cType != null || trip.b2cDetail != null) && (
            <TripB2CDetailsCard trip={trip} />
          )}

          {/* Back-Dated (Offline) Trip Audit & Maker-Checker Status (FR-1105, FR-1106) */}
          {trip.isBackdated && (
            <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Offline Physical Trip Sheet Audit (FR-1106)
                  </h3>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                  trip.reviewStatus === 'APPROVED'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : trip.reviewStatus === 'REJECTED'
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}>
                  {trip.reviewStatus || 'PENDING_REVIEW'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-white p-3 rounded-xl border border-amber-100">
                <div>
                  <span className="text-[10px] font-semibold text-text-muted uppercase">Manual Odometer</span>
                  <p className="font-mono font-bold text-text mt-0.5 flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-primary" />
                    {trip.startOdometerReading ?? 0} km → {trip.endOdometerReading ?? 0} km
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-text-muted uppercase">Calculated Distance</span>
                  <p className="font-mono font-bold text-primary mt-0.5">
                    {(trip.endOdometerReading || 0) - (trip.startOdometerReading || 0)} km
                  </p>
                </div>
              </div>

              {trip.justification && (
                <div className="text-xs text-amber-900 bg-amber-100/50 p-2.5 rounded-xl border border-amber-200/60">
                  <span className="font-semibold block text-[10px] uppercase text-amber-800">Audit Justification</span>
                  <p className="italic mt-0.5">{trip.justification}</p>
                </div>
              )}
            </div>
          )}

          {/* Route details */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" />
              Route
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500 shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase">Pickup Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.pickupAddress}</p>
                </div>
              </div>

              <div className="w-0.5 h-6 bg-border ml-1.5" />

              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-primary shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-primary uppercase">Dropoff Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.dropAddress}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Driver & Vehicle Specifications */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <Car className="w-4 h-4 text-primary" />
              Assigned Fleet Resource
            </h3>

            {trip.driverId ? (
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-text-muted">Assigned Driver:</span>
                    {isOutsourced && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        OUTSOURCED
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-text text-sm mt-0.5">{trip.driverName}</p>
                  <p className="font-mono text-text-muted mt-0.5">{trip.driverPhone}</p>
                </div>
                <div>
                  <span className="text-text-muted">Vehicle Assigned:</span>
                  <p className="font-mono font-bold text-primary text-sm mt-0.5">
                    {trip.driverVehicleNumber || trip.vehicleNumber || 'Plate pending'}
                  </p>
                  <p className="text-text-muted mt-0.5">
                    {trip.vehicleName ? `${trip.vehicleName} • ` : ''}
                    {trip.vehicleType}
                    {trip.transmission ? ` (${trip.transmission})` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold text-amber-900 block">Driver Not Yet Assigned</span>
                  <span className="text-amber-800 text-[11px]">
                    Vehicle: {trip.vehicleName ? `${trip.vehicleName} (${trip.vehicleType})` : trip.vehicleType}
                    {trip.vehicleNumber ? ` • ${trip.vehicleNumber}` : ''}
                    {trip.transmission ? ` • ${trip.transmission}` : ''}
                  </span>
                </div>
                <Button
                  size="sm"
                  onClick={() => onAssignDriver(trip)}
                  className="bg-primary hover:bg-primary-dark text-white font-semibold text-xs"
                >
                  Assign Driver
                </Button>
              </div>
            )}
          </div>

          {/* B2B Contact & Category Details */}
          <TripContactCard trip={trip} />
          <TripCategoryDetailsCard trip={trip} showAdditionalContact={false} />

          {/* Financials & Payout */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-primary" />
                Fare &amp; Driver Payout
              </h3>
              <div className="flex items-center gap-2">
                {isOutsourced && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    Outsourced Payout Model (FR-511)
                  </span>
                )}
                {canEditTripAmount && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditAmountOpen(true)}
                    disabled={trip.isAmountEditable === false}
                    title={
                      trip.isAmountEditable === false
                        ? trip.amountEditLockReason || 'Locked after billing'
                        : 'Edit client trip amount (FR-1102)'
                    }
                    className="text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3 text-primary" />
                    <span>Edit Amount</span>
                  </Button>
                )}
              </div>
            </div>

            {isOutsourced ? (
              <Link to={`${TRIPS}/${trip.id}`} className="text-sm font-medium text-primary hover:underline">
                View outsourced share in trip details
              </Link>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-center text-xs">
                <div className="p-3 bg-gray-50 rounded-xl border border-border">
                  <span className="text-[10px] font-semibold text-text-muted uppercase">Agreed Fare</span>
                  <p className="text-lg font-bold text-text mt-0.5">
                    <MaskedAmount amount={trip.tripAmount} showLockIcon />
                  </p>
                </div>

                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-[10px] font-semibold text-emerald-800 uppercase">Driver Payout</span>
                  <p className="text-lg font-bold text-emerald-700 mt-0.5">
                    <MaskedAmount amount={trip.driverShareAmount} />
                  </p>
                  {trip.driverType && (
                    <span className="text-[10px] text-emerald-700 font-semibold uppercase">
                      {trip.driverType.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Odometer & Distance Verification (FR-601 – FR-610) */}
          <TripOdometerVerificationCard trip={trip} />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-border bg-surface shrink-0 flex flex-wrap items-center justify-between gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>

          <div className="flex items-center gap-2">
            <Link
              to={`${TRIPS}/${trip.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-primary hover:bg-purple-50 transition-colors"
            >
              <span>Inspect Full Proofs</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            {(trip.isEditable ?? trip.status === 'ASSIGNED') && canEditPreStart && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditPreStartOpen(true)}
                className="border-purple-200 text-primary hover:bg-purple-50 text-xs font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Pre-Start</span>
              </Button>
            )}

            {canAssignDriver && !trip.driverId && trip.status === 'UNASSIGNED' && (
              <Button
                onClick={() => onAssignDriver(trip)}
                className="bg-primary hover:bg-primary-dark text-white font-semibold px-4 cursor-pointer"
              >
                Assign Driver
              </Button>
            )}
          </div>
        </div>
      </Drawer>

      {/* Edit Pre-Start Trip Modal */}
      {isEditPreStartOpen && (
        <EditPreStartTripModal
          trip={trip}
          isOpen={isEditPreStartOpen}
          onClose={() => setIsEditPreStartOpen(false)}
        />
      )}

      {/* Edit Trip Amount Modal (FR-1102) */}
      {isEditAmountOpen && (
        <EditTripAmountModal
          trip={trip}
          isOpen={isEditAmountOpen}
          onClose={() => setIsEditAmountOpen(false)}
        />
      )}
    </>
  )
}
