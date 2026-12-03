import React, { useState } from 'react'
import { STAFF_ROLES } from '@/Lib/Constants'
import {
  Gauge,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ImageIcon,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useTripOdometer } from '../Hooks/UseOdometerQueries'
import { ResolveOdometerModal } from './ResolveOdometerModal'
import { TripPhotoLightbox, type LightboxPhoto } from './TripPhotoLightbox'
import type { Trip } from '../Types'
import type { TripOdometerVerification } from '../Types/OdometerTypes'

function buildFallbackOdometerData(trip: Trip): TripOdometerVerification | null {
  const ev = trip.evidence
  const startReading = ev?.startOdometerReading ?? trip.startOdometerReading ?? null
  const endReading = ev?.endOdometerReading ?? trip.endOdometerReading ?? null
  const startPhotoKey = ev?.startOdometerPhoto?.key ?? ''
  const endPhotoKey = ev?.endOdometerPhoto?.key ?? null

  if (startReading == null && !startPhotoKey && !endPhotoKey) {
    return null
  }

  const odometerDistanceKm =
    ev?.odometerDistanceKm ??
    (startReading != null && endReading != null ? Number((endReading - startReading).toFixed(2)) : null)

  return {
    id: `fallback-${trip.id}`,
    tripId: trip.id,
    startOdometerReading: startReading ?? 0,
    startOdometerPhotoKey: startPhotoKey,
    startOdometerPhotoUrl: ev?.startOdometerPhoto?.viewUrl ?? null,
    endOdometerReading: endReading,
    endOdometerPhotoKey: endPhotoKey,
    endOdometerPhotoUrl: ev?.endOdometerPhoto?.viewUrl ?? null,
    odometerDistanceKm,
    gpsDistanceKm: ev?.gpsDistanceKm ?? null,
    discrepancyPercent: ev?.discrepancyPercent ?? null,
    isDiscrepancyHeld: false,
    driverExplanation: ev?.driverExplanation ?? null,
    resolvedById: null,
    resolutionNote: null,
    resolvedAt: null,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
  }
}

interface TripOdometerVerificationCardProps {
  trip: Trip
}

export const TripOdometerVerificationCard: React.FC<TripOdometerVerificationCardProps> = ({
  trip,
}) => {
  const currentAdmin = useAuthStore((s) => s.admin)
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false)
  const [previewPhoto, setPreviewPhoto] = useState<LightboxPhoto | null>(null)

  const { data: fetchedOdometerData, isLoading } = useTripOdometer(trip.id)
  const odometerData = fetchedOdometerData ?? buildFallbackOdometerData(trip)

  const canResolve =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === STAFF_ROLES.SUPER_ADMIN ||
    currentAdmin?.role === STAFF_ROLES.ADMIN ||
    currentAdmin?.role === STAFF_ROLES.OPERATIONS_EXECUTIVE ||
    currentAdmin?.role === STAFF_ROLES.OPS_EXECUTIVE ||
    Boolean(currentAdmin?.role === STAFF_ROLES.LEAD_HEAD && currentAdmin.leadHeadApprovals?.includes('DISCREPANCY'))

  if (isLoading && !odometerData) {
    return (
      <div className="p-4 bg-surface border border-border rounded-2xl space-y-3 animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-1/3" />
        <div className="h-16 bg-gray-100 rounded-xl" />
      </div>
    )
  }

  if (!odometerData) {
    return (
      <div className="p-4 bg-surface border border-border rounded-2xl space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Gauge className="w-4 h-4 text-primary" />
          Distance Verification & Odometer (FR-601 – FR-610)
        </h3>
        <p className="text-xs text-text-muted bg-page p-3 rounded-xl border border-border">
          {trip.status === 'UNASSIGNED' || trip.status === 'ASSIGNED'
            ? 'Odometer readings and GPS distance cross-checks will be captured automatically when the driver starts and completes the trip.'
            : 'No odometer verification record currently logged for this trip.'}
        </p>
      </div>
    )
  }

  const isHeld = odometerData.isDiscrepancyHeld
  const isResolved = Boolean(odometerData.resolvedAt)
  const discrepancy = odometerData.discrepancyPercent
  const isHighVariance = discrepancy != null && discrepancy > 10.0

  const startPhotoUrl =
    odometerData.startOdometerPhotoUrl ||
    trip.evidence?.startOdometerPhoto?.viewUrl ||
    odometerData.startOdometerPhotoKey
  const endPhotoUrl =
    odometerData.endOdometerPhotoUrl ||
    trip.evidence?.endOdometerPhoto?.viewUrl ||
    odometerData.endOdometerPhotoKey

  return (
    <div className="p-4 bg-surface border border-border rounded-2xl space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Gauge className="w-4 h-4 text-primary" />
          Distance Verification & Odometer
        </h3>
        {isHeld ? (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            Payout Held for Review
          </span>
        ) : isResolved ? (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Variance Resolved
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-gray-500" />
            {fetchedOdometerData ? 'Verified' : 'Evidence Recorded'}
          </span>
        )}
      </div>

      {/* Start and End Odometer Cards */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        {/* Start Odometer */}
        <div className="p-3 bg-page rounded-xl border border-border space-y-2">
          <span className="text-[10px] font-bold text-text-muted uppercase block">Start Reading</span>
          <p className="text-base font-bold text-text font-mono">
            {odometerData.startOdometerReading.toLocaleString()} km
          </p>
          {odometerData.startOdometerPhotoKey && (
            <button
              type="button"
              onClick={() =>
                setPreviewPhoto({
                  title: 'Start Odometer Photo',
                  url: startPhotoUrl,
                  fallbackKey: odometerData.startOdometerPhotoKey,
                })
              }
              className="w-full text-left group space-y-1.5 cursor-pointer"
            >
              {startPhotoUrl && /^https?:\/\//i.test(startPhotoUrl) && (
                <div className="h-24 w-full rounded-lg overflow-hidden border border-border bg-black/5">
                  <img
                    src={startPhotoUrl}
                    alt="Start Odometer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              )}
              <span className="text-[11px] text-primary hover:text-primary-dark font-medium flex items-center gap-1">
                <ImageIcon className="w-3 h-3" />
                <span>View Start Photo</span>
              </span>
            </button>
          )}
        </div>

        {/* End Odometer */}
        <div className="p-3 bg-page rounded-xl border border-border space-y-2">
          <span className="text-[10px] font-bold text-text-muted uppercase block">End Reading</span>
          <p className="text-base font-bold text-text font-mono">
            {odometerData.endOdometerReading != null
              ? `${odometerData.endOdometerReading.toLocaleString()} km`
              : 'In Progress'}
          </p>
          {odometerData.endOdometerPhotoKey && (
            <button
              type="button"
              onClick={() =>
                setPreviewPhoto({
                  title: 'End Odometer Photo',
                  url: endPhotoUrl,
                  fallbackKey: odometerData.endOdometerPhotoKey,
                })
              }
              className="w-full text-left group space-y-1.5 cursor-pointer"
            >
              {endPhotoUrl && /^https?:\/\//i.test(endPhotoUrl) && (
                <div className="h-24 w-full rounded-lg overflow-hidden border border-border bg-black/5">
                  <img
                    src={endPhotoUrl}
                    alt="End Odometer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              )}
              <span className="text-[11px] text-primary hover:text-primary-dark font-medium flex items-center gap-1">
                <ImageIcon className="w-3 h-3" />
                <span>View End Photo</span>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Distance Comparison & Variance */}
      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
          <span className="text-[10px] font-semibold text-text-muted uppercase block">
            Odometer Dist
          </span>
          <p className="text-sm font-bold text-text mt-0.5">
            {odometerData.odometerDistanceKm != null
              ? `${odometerData.odometerDistanceKm.toFixed(1)} km`
              : '—'}
          </p>
          <span className="text-[10px] text-text-muted block mt-0.5">End − Start meter</span>
        </div>

        <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
          <span className="text-[10px] font-semibold text-text-muted uppercase block">
            GPS Dist
          </span>
          <p className="text-sm font-bold text-text mt-0.5">
            {odometerData.gpsDistanceKm != null
              ? `${odometerData.gpsDistanceKm.toFixed(1)} km`
              : 'Not recorded'}
          </p>
          <span className="text-[10px] text-text-muted block mt-0.5">
            {odometerData.gpsDistanceKm != null ? 'Tracked by app' : 'No GPS data sent'}
          </span>
        </div>

        <div
          className={`p-2.5 rounded-xl border ${
            discrepancy == null
              ? isHeld || odometerData.gpsDistanceKm == null
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-gray-50 border-border text-text-muted'
              : isHighVariance
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span className="text-[10px] font-semibold uppercase block">Variance</span>
          <p className="text-sm font-bold mt-0.5">
            {discrepancy != null ? `${discrepancy.toFixed(1)}%` : 'Unavailable'}
          </p>
          <span className="text-[10px] opacity-80 block mt-0.5">
            {discrepancy == null
              ? 'Needs GPS distance'
              : isHighVariance
                ? 'Exceeds 10% limit'
                : 'Odometer vs GPS'}
          </span>
        </div>
      </div>

      {/* Driver Explanation */}
      {odometerData.driverExplanation && (
        <div className="p-3 bg-amber-50/70 border border-amber-200/90 rounded-xl space-y-1">
          <span className="text-[10px] font-bold text-amber-900 uppercase flex items-center gap-1">
            <FileText className="w-3 h-3 text-amber-700" />
            Driver's Route Explanation
          </span>
          <p className="text-xs text-amber-950 italic">"{odometerData.driverExplanation}"</p>
        </div>
      )}

      {/* Payout Hold Status & Resolution Action */}
      {isHeld && (
        <div className="p-3.5 bg-amber-50/80 border border-amber-300 rounded-xl space-y-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-snug">
              <span className="font-bold block">
                {isHighVariance ? 'Distance Variance Exceeds SLA Threshold (> 10%)' : 'Distance Verification Requires Review'}
              </span>
              Under PRD FR-609, driver wallet credit is held pending Operations/Admin review of physical odometer evidence.
            </div>
          </div>

          {canResolve && (
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="sm"
                onClick={() => setIsResolveModalOpen(true)}
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-xs"
              >
                Resolve Distance Variance
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Resolved Audit Record */}
      {isResolved && (
        <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1 text-xs text-emerald-900">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Variance Resolved & Payout Released</span>
          </div>
          {odometerData.resolutionNote && (
            <p className="text-[11px] text-emerald-800 pl-5">
              Note: {odometerData.resolutionNote}
            </p>
          )}
          {odometerData.resolvedAt && (
            <p className="text-[10px] text-emerald-700 pl-5 font-mono">
              Resolved at: {new Date(odometerData.resolvedAt).toLocaleString('en-IN', { hour12: true })}
            </p>
          )}
        </div>
      )}

      {/* Resolve Modal */}
      {isResolveModalOpen && fetchedOdometerData?.isDiscrepancyHeld && (
        <ResolveOdometerModal
          tripId={trip.id}
          tripCode={trip.tripCode}
          driverName={trip.driverName}
          odometerDistanceKm={odometerData.odometerDistanceKm ?? 0}
          gpsDistanceKm={odometerData.gpsDistanceKm}
          discrepancyPercent={odometerData.discrepancyPercent}
          driverExplanation={odometerData.driverExplanation}
          isOpen={isResolveModalOpen}
          onClose={() => setIsResolveModalOpen(false)}
        />
      )}

      {/* Photo Preview Lightbox */}
      <TripPhotoLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  )
}
