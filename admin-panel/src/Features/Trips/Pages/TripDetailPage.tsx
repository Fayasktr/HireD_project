import React, { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Car,
  Clock,
  History,
  IndianRupee,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  ShieldAlert,
  UserCheck,
  UserCog,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { formatPhoneNumber } from '@/Components/Ui'
import { DRIVERS } from '@/Lib/Constants'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { EditPreStartTripModal } from '../Components/EditPreStartTripModal'
import { EditTripAmountModal } from '../Components/EditTripAmountModal'
import { TripActivityTimeline } from '@/Features/TripLogs/Components/TripActivityTimeline'
import { TripOrderLink } from '@/Features/Trips/Components/TripOrderLink'
import { canEditPreStartRole, canEditTripAmountRole } from '../Utils/TripEditPermissions'
import { OutsourcedShareCard } from '../Components/OutsourcedShareCard'
import { TripB2CDetailsCard } from '../Components/TripB2CDetailsCard'
import { TripClosureOtpCard } from '../Components/TripClosureOtpCard'
import { TripOdometerVerificationCard } from '../Components/TripOdometerVerificationCard'
import { TripEvidenceGalleryCard } from '../Components/TripEvidenceGalleryCard'
import { TripExpensesCard } from '../Components/TripExpensesCard'
import { TripClosureAndRatingCard } from '../Components/TripClosureAndRatingCard'
import { TripRecoveryHistory } from '../Components/TripRecoveryHistory'
import { TripRecoveryActions } from '../Components/TripRecoveryActions'
import { useTripDetail } from '../Hooks/UseTripQueries'

const statusStyles: Record<string, string> = {
  UNASSIGNED: 'bg-amber-100 text-amber-800 border-amber-300',
  ASSIGNED: 'bg-purple-100 text-purple-800 border-purple-300',
  STARTED: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  CLOSED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  CANCELLED: 'bg-rose-100 text-rose-800 border-rose-300',
}

function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  })
}

function formatDriverTypeLabel(driverType: string | null | undefined): string {
  if (!driverType) return 'Standard Driver'
  return driverType.replace(/_/g, ' ')
}

export const TripDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const currentAdmin = useAuthStore((s) => s.admin)

  const [activeTab, setActiveTab] = useState<'details' | 'logs'>('details')
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isEditAmountOpen, setIsEditAmountOpen] = useState(false)
  const [isAssignOpen, setIsAssignOpen] = useState(false)

  const { data: trip, isLoading, isError, error, refetch } = useTripDetail(id ?? null)

  const canEditTrip = canEditPreStartRole(currentAdmin)
  const canEditAmount = canEditTripAmountRole(currentAdmin)
  const { can } = usePermission()
  const backRoute = can('trips:view') ? '/trips' : '/invoices'
  const backTarget = (location.state as { from?: string } | null)?.from || backRoute
  const backLabel = can('trips:view') ? 'Back to Trips' : 'Back to Invoices'

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-40 bg-surface border border-border rounded-xl animate-pulse" />
        <div className="h-48 bg-surface border border-border rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 bg-surface border border-border rounded-2xl animate-pulse" />
          <div className="h-72 bg-surface border border-border rounded-2xl animate-pulse" />
        </div>
      </div>
    )
  }

  if (isError || !trip) {
    return (
      <div className="p-6 bg-surface border border-border rounded-2xl space-y-4">
        <Button type="button" variant="outline" size="sm" onClick={() => navigate(backTarget)}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          {backLabel}
        </Button>
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800 flex items-center justify-between gap-4">
          <span>{error instanceof Error ? error.message : 'Trip not found or failed to load.'}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const isEditableStatus = trip.isEditable ?? trip.status === 'ASSIGNED'
  const recoveryOrderId = trip.recoveryOrderId ?? trip.orderId
  const payoutAmount =
    trip.payoutSnapshot?.calculatedAmount ?? trip.outsourcedAmount ?? trip.driverShareAmount ?? 0
  const effectiveDriverType =
    trip.payoutSnapshot?.driverType || trip.appliedDriverType || trip.driverType
  const startedAt = trip.evidence?.startedAt ?? trip.startedAt
  const completedAt = trip.evidence?.completedAt ?? trip.evidence?.endedAt ?? trip.completedAt ?? trip.closedAt

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(backTarget)}
              className="text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              {backLabel}
            </Button>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                {trip.tripCode}
              </span>
              <TripOrderLink trip={trip} canViewOrders={can('orders:view')} />
              {trip.entityType === 'B2C' ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300 uppercase tracking-wider">
                  B2C {trip.b2cType === 'ROUND_TRIP' ? 'Round Trip' : 'One Way'}
                </span>
              ) : trip.category ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
                  {trip.category.replace(/_/g, ' ')}
                </span>
              ) : null}
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                  statusStyles[trip.status] || 'bg-gray-100 text-gray-600 border-gray-200'
                }`}
              >
                {trip.status}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-text">{trip.clientName}</h1>
            <p className="text-xs text-text-muted font-mono">
              Contact: {trip.contactPersonName} • {formatPhoneNumber(trip.contactPersonPhone)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditTrip && !trip.isBackdated && <TripRecoveryActions key={trip.id} trip={trip} />}
            {isEditableStatus && canEditTrip && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditOpen(true)}
                className="border-purple-200 text-primary hover:bg-purple-50 text-xs font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 mr-1.5" />
                Edit Pre-Start
              </Button>
            )}

            {canEditAmount && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={trip.isAmountEditable === false}
                onClick={() => setIsEditAmountOpen(true)}
                className="text-xs font-semibold cursor-pointer"
              >
                <IndianRupee className="w-3.5 h-3.5 mr-1" />
                Edit Amount
              </Button>
            )}

            {(trip.status === 'UNASSIGNED' || trip.status === 'ASSIGNED') && canEditTrip && (
              <Button
                type="button"
                size="sm"
                onClick={() => setIsAssignOpen(true)}
                className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5 mr-1.5" />
                {trip.driverId ? 'Reassign Driver' : 'Assign Driver'}
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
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
            Overview &amp; Proofs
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

      {activeTab === 'logs' ? (
        <div className="bg-surface border border-border rounded-2xl p-5">
          {recoveryOrderId && can('orders:view') && (
            <TripRecoveryHistory orderId={recoveryOrderId} tripId={trip.id} />
          )}
          <TripActivityTimeline tripId={trip.id} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Route, Proofs, Odometer, Expenses, Closure */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-text uppercase tracking-wider">
                Route &amp; Schedule
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase block">
                      Pickup
                    </span>
                    <p className="text-text font-medium">{trip.pickupAddress}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Navigation className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase block">
                      Drop
                    </span>
                    <p className="text-text font-medium">{trip.dropAddress}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border text-xs">
                <div className="flex items-center gap-2 text-text">
                  <Calendar className="w-4 h-4 text-primary shrink-0" />
                  <span>Scheduled: {formatIstDateTime(trip.scheduledDatetime)}</span>
                </div>
                <div className="flex items-center gap-2 text-text">
                  <Car className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    Vehicle:{' '}
                    {trip.vehicleName ? `${trip.vehicleName} (${trip.vehicleType})` : trip.vehicleType}
                    {trip.vehicleNumber ? ` • ${trip.vehicleNumber}` : ''}
                  </span>
                </div>
                {startedAt && (
                  <div className="flex items-center gap-2 text-text">
                    <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Started: {formatIstDateTime(startedAt)}</span>
                  </div>
                )}
                {completedAt && (
                  <div className="flex items-center gap-2 text-text">
                    <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Completed: {formatIstDateTime(completedAt)}</span>
                  </div>
                )}
              </div>
            </div>

            {(trip.entityType === 'B2C' || trip.b2cType != null || trip.b2cDetail != null) && (
              <TripB2CDetailsCard trip={trip} />
            )}

            {trip.isBackdated && (
              <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-900 uppercase">
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  Offline Physical Trip Sheet Audit ({trip.reviewStatus || 'PENDING_REVIEW'})
                </div>
                {trip.justification && <p className="italic text-amber-900">{trip.justification}</p>}
              </div>
            )}

            {effectiveDriverType === 'OUTSOURCED' && <OutsourcedShareCard key={trip.id} trip={trip} />}
            <TripEvidenceGalleryCard trip={trip} />
            <TripOdometerVerificationCard trip={trip} />
            <TripExpensesCard expenses={trip.expenses} />
            <TripClosureAndRatingCard trip={trip} />
          </div>

          {/* Right Column: Closure OTP, Driver & Phase 2 Commercials */}
          <div className="space-y-6">
            <TripClosureOtpCard trip={trip} />
            <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-text uppercase tracking-wider">
                Assigned Driver
              </h2>
              {trip.driverId ? (
                <div className="space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-0 items-center gap-2 font-bold text-text">
                      <UserCheck className="w-4 h-4 text-primary shrink-0" />
                      <span className="wrap-break-word min-w-0">{trip.driverName || 'Assigned Driver'}</span>
                    </div>
                    {effectiveDriverType && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-primary border border-purple-200 uppercase">
                        {formatDriverTypeLabel(effectiveDriverType)}
                      </span>
                    )}
                  </div>
                  {trip.driverPhone && (
                    <div className="flex items-center gap-2 text-xs text-text-muted font-mono">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatPhoneNumber(trip.driverPhone)}</span>
                    </div>
                  )}
                  {trip.driverVehicleNumber && (
                    <p className="text-xs text-text-muted font-mono">{trip.driverVehicleNumber}</p>
                  )}
                  {can('drivers:view') && (
                    <Button
                      variant="outline"
                      size="sm"
                      fullWidth
                      className="mt-2"
                      onClick={() => navigate(`${DRIVERS}/${trip.driverId}`)}
                    >
                      View Driver Details
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
                  Awaiting Driver Assignment
                </p>
              )}
            </div>

            <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-text uppercase tracking-wider">
                  Fare &amp; Driver Payout
                </h2>
                {trip.payoutStatus && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-page border border-border text-text-muted uppercase">
                    {trip.payoutStatus.replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 bg-page rounded-xl border border-border">
                  <span className="text-text-muted font-semibold">Agreed Client Fare</span>
                  <span className="font-bold text-text font-mono text-sm">
                    <MaskedAmount amount={trip.tripAmount} showLockIcon />
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                  <div>
                    <span className="text-emerald-800 font-semibold block">Driver Payout</span>
                    {effectiveDriverType && (
                      <span className="text-[10px] text-emerald-700 uppercase font-medium">
                        {formatDriverTypeLabel(effectiveDriverType)}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-emerald-700 font-mono text-sm">
                    <MaskedAmount amount={payoutAmount} />
                  </span>
                </div>

                {trip.payoutSnapshot && (
                  <div className="p-3 bg-page rounded-xl border border-border space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-text-muted">Verified Distance</span>
                      <span className="font-mono font-semibold text-text">
                        {trip.payoutSnapshot.distanceKm.toFixed(1)} km
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-muted">Chart Base Rate</span>
                      <span className="font-mono font-semibold text-text">
                        <MaskedAmount amount={trip.payoutSnapshot.baseRate} />
                        {trip.payoutSnapshot.isAfterEightPm ? ' (After 8 PM)' : ''}
                      </span>
                    </div>
                    {trip.payoutSnapshot.driverType === 'SALARIED' && (
                      <div className="flex justify-between">
                        <span className="text-text-muted">Salaried Share %</span>
                        <span className="font-mono font-semibold text-text">
                          {trip.payoutSnapshot.applicablePercent}%
                        </span>
                      </div>
                    )}
                    {trip.payoutSnapshot.isHeldForReview && (
                      <p className="text-amber-800 font-semibold pt-1 border-t border-border">
                        Payout Held: {trip.payoutSnapshot.holdReason || 'Pending verification review'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isEditOpen && (
        <EditPreStartTripModal
          trip={trip}
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {isEditAmountOpen && (
        <EditTripAmountModal
          trip={trip}
          isOpen={isEditAmountOpen}
          onClose={() => setIsEditAmountOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {isAssignOpen && (
        <AssignDriverModal
          trip={trip}
          isOpen={isAssignOpen}
          onClose={() => setIsAssignOpen(false)}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  )
}
