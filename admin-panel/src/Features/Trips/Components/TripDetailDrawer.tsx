import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  MapPin,
  Car,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ShieldAlert,
  Pencil,
  Gauge,
  History,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { TRIPS } from '@/Lib/Constants'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { formatPhoneNumber } from '@/Components/Ui'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useUpdateTripOutsourcedShare } from '../Hooks/UseTripQueries'
import { toast } from '@/Store/UseToastStore'
import { TripB2CDetailsCard } from './TripB2CDetailsCard'
import { EditPreStartTripModal } from './EditPreStartTripModal'
import { EditTripAmountModal } from './EditTripAmountModal'
import { TripOdometerVerificationCard } from './TripOdometerVerificationCard'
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
  const updateOutsourcedMutation = useUpdateTripOutsourcedShare()

  const [activeTab, setActiveTab] = useState<'details' | 'logs'>(initialTab)
  const [prevDrawerKey, setPrevDrawerKey] = useState(`${isOpen}-${initialTab}-${trip?.id ?? ''}`)
  const [isEditingOutsourced, setIsEditingOutsourced] = useState(false)
  const [isEditPreStartOpen, setIsEditPreStartOpen] = useState(false)
  const [isEditAmountOpen, setIsEditAmountOpen] = useState(false)
  const [editAmount, setEditAmount] = useState<number | ''>('')
  const [editReason, setEditReason] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const currentDrawerKey = `${isOpen}-${initialTab}-${trip?.id ?? ''}`
  if (prevDrawerKey !== currentDrawerKey) {
    setPrevDrawerKey(currentDrawerKey)
    if (isOpen) {
      setActiveTab(initialTab)
    }
  }

  if (!isOpen || !trip) return null

  const isOutsourced = trip.driverType === 'OUTSOURCED' || trip.outsourcedAmount != null
  const currentOutsourcedAmount = trip.outsourcedAmount ?? trip.driverShareAmount ?? 0
  const isHeldForReview = Boolean(trip.isHeldForReview || currentOutsourcedAmount > 1000)

  const canEditOutsourced =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === 'SUPER_ADMIN' ||
    currentAdmin?.role === 'ADMIN' ||
    currentAdmin?.role === 'OPERATIONS_EXECUTIVE' ||
    currentAdmin?.role === 'OPS_EXECUTIVE' ||
    currentAdmin?.role === 'LEAD_HEAD'

  const canEditPreStart = canEditPreStartRole(currentAdmin)
  const canEditTripAmount = canEditTripAmountRole(currentAdmin) && canViewPrices
  const canAssignDriver = can('trips:manage')
  const handleStartEditOutsourced = () => {
    setEditAmount(currentOutsourcedAmount)
    setEditReason('')
    setEditError(null)
    setIsEditingOutsourced(true)
  }

  const handleSaveOutsourced = async (e: React.FormEvent) => {
    e.preventDefault()
    setEditError(null)
    const val = Number(editAmount)
    if (isNaN(val) || val <= 0) {
      setEditError('Please enter a valid positive payout amount (₹).')
      return
    }
    if (editReason.trim().length < 5) {
      setEditError('Adjustment reason is mandatory (minimum 5 characters).')
      return
    }

    try {
      await updateOutsourcedMutation.mutateAsync({
        tripId: trip.id,
        outsourcedAmount: val,
        reason: editReason.trim(),
      })

      if (val > 1000) {
        toast.info(`Outsourced share updated to ₹${val} (Held for Lead/Head review)`)
      } else {
        toast.success(`Outsourced share updated to ₹${val}`)
      }
      setIsEditingOutsourced(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update outsourced share.'
      setEditError(msg)
      toast.error(msg)
    }
  }

  const statusStyles: Record<string, string> = {
    UNASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
    ASSIGNED: 'bg-indigo-50 text-primary border-purple-200',
    STARTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    COMPLETED: 'bg-gray-100 text-gray-700 border-gray-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className="fixed top-0 right-0 bottom-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border bg-surface shrink-0 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                  {trip.tripCode}
                </span>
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

          {/* Route & Coordinate Details */}
          <div className="p-4 bg-surface border border-border rounded-2xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" />
              Route & Geographic Coordinates
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500 shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase">Pickup Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.pickupAddress}</p>
                  <p className="font-mono text-[11px] text-text-muted mt-0.5">
                    Coordinates: [{trip.pickupLatitude.toFixed(4)}, {trip.pickupLongitude.toFixed(4)}]
                  </p>
                </div>
              </div>

              <div className="w-0.5 h-6 bg-border ml-1.5" />

              <div className="flex items-start gap-3">
                <div className="w-3 h-3 rounded-full bg-primary shrink-0 mt-1" />
                <div>
                  <span className="text-[10px] font-bold text-primary uppercase">Dropoff Location</span>
                  <p className="text-text font-medium text-sm mt-0.5">{trip.dropAddress}</p>
                  <p className="font-mono text-[11px] text-text-muted mt-0.5">
                    Coordinates: [{trip.dropLatitude.toFixed(4)}, {trip.dropLongitude.toFixed(4)}]
                  </p>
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

            {/* Outsourced Trip Share Review Badge & Details */}
            {isOutsourced ? (
              <div className="space-y-3">
                <div className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-900">
                      Outsourced Driver Agreed Compensation
                    </span>
                    {isHeldForReview ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900 flex items-center gap-1 border border-amber-300">
                        <AlertTriangle className="w-3 h-3 text-amber-700" />
                        Held for Lead/Head Review (&gt; ₹1,000)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Agreed Share Approved
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="p-2.5 bg-white rounded-lg border border-amber-200 text-center">
                      <span className="text-[10px] font-semibold text-text-muted uppercase block">
                        Client Trip Fare
                      </span>
                      <p className="text-base font-bold text-text mt-0.5">
                        <MaskedAmount amount={trip.tripAmount} showLockIcon />
                      </p>
                    </div>

                    <div className="p-2.5 bg-white rounded-lg border border-amber-200 text-center">
                      <span className="text-[10px] font-semibold text-amber-800 uppercase block">
                        Driver Agreed Share
                      </span>
                      <p className="text-base font-bold text-amber-700 mt-0.5">
                        <MaskedAmount amount={currentOutsourcedAmount} />
                      </p>
                    </div>
                  </div>

                  {isHeldForReview && (
                    <div className="text-[11px] text-amber-800 bg-amber-100/60 p-2 rounded-lg border border-amber-200 flex items-start gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        Under PRD FR-103 / FR-511, outsourced amounts exceeding ₹1,000 are held pending approval from Lead/Head before wallet credit.
                      </span>
                    </div>
                  )}

                  {/* Edit Button / Form */}
                  {canEditOutsourced && !isEditingOutsourced && (
                    <div className="pt-1 flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleStartEditOutsourced}
                        className="text-xs flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-primary" />
                        <span>Edit Agreed Share</span>
                      </Button>
                    </div>
                  )}

                  {isEditingOutsourced && (
                    <form onSubmit={handleSaveOutsourced} noValidate className="p-3 bg-white border border-amber-300 rounded-xl space-y-3 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-900">
                          Adjust Outsourced Share (FR-515)
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingOutsourced(false)}
                          className="text-xs text-gray-500 hover:text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>

                      {editError && (
                        <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded border border-rose-200">
                          {editError}
                        </p>
                      )}

                      <div className="space-y-1">
                        <label htmlFor="new-outsourced-amount" className="block text-[11px] font-semibold text-gray-700">
                          New Outsourced Amount (₹)
                        </label>
                        <input
                          id="new-outsourced-amount"
                          type="number"
                          min={1}
                          step={10}
                          value={editAmount}
                          onChange={(e) =>
                            setEditAmount(e.target.value === '' ? '' : Number(e.target.value))
                          }
                          required
                          className="w-full px-2.5 py-1.5 text-xs bg-page border border-border rounded-lg text-text focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="outsourced-edit-reason" className="block text-[11px] font-semibold text-gray-700">
                          Mandatory Audit Reason (min 5 chars)
                        </label>
                        <input
                          id="outsourced-edit-reason"
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="e.g. Urgent long-distance night dispatch rate negotiated"
                          required
                          className="w-full px-2.5 py-1.5 text-xs bg-page border border-border rounded-lg text-text focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setIsEditingOutsourced(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={updateOutsourcedMutation.isPending}
                        >
                          {updateOutsourcedMutation.isPending ? 'Saving...' : 'Save Share'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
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

            {(trip.status === 'ASSIGNED' || trip.status === 'UNASSIGNED' || trip.status === 'STARTED') && canEditPreStart && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditPreStartOpen(true)}
                className="border-purple-200 text-primary hover:bg-purple-50 text-xs font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{trip.status === 'STARTED' ? 'Edit Active Trip' : 'Edit Pre-Start'}</span>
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
      </aside>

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
