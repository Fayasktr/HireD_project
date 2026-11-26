import React, { useState } from 'react'
import {
  Gauge,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ExternalLink,
  ImageIcon,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useTripOdometer } from '../Hooks/UseOdometerQueries'
import { ResolveOdometerModal } from './ResolveOdometerModal'
import type { Trip } from '../Types'

interface TripOdometerVerificationCardProps {
  trip: Trip
}

export const TripOdometerVerificationCard: React.FC<TripOdometerVerificationCardProps> = ({
  trip,
}) => {
  const currentAdmin = useAuthStore((s) => s.admin)
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false)
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(null)

  const { data: odometerData, isLoading, isError } = useTripOdometer(trip.id)

  const canResolve =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === 'SUPER_ADMIN' ||
    currentAdmin?.role === 'ADMIN' ||
    currentAdmin?.role === 'OPERATIONS_EXECUTIVE' ||
    currentAdmin?.role === 'OPS_EXECUTIVE' ||
    currentAdmin?.role === 'LEAD_HEAD'

  if (isLoading) {
    return (
      <div className="p-4 bg-surface border border-border rounded-2xl space-y-3 animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-1/3" />
        <div className="h-16 bg-gray-100 rounded-xl" />
      </div>
    )
  }

  if (isError || !odometerData) {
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
            Verified
          </span>
        )}
      </div>

      {/* Start and End Odometer Cards */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        {/* Start Odometer */}
        <div className="p-3 bg-page rounded-xl border border-border space-y-1.5">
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
                  url: odometerData.startOdometerPhotoKey,
                })
              }
              className="text-[11px] text-primary hover:text-primary-dark font-medium flex items-center gap-1 cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              <span>View Start Photo</span>
            </button>
          )}
        </div>

        {/* End Odometer */}
        <div className="p-3 bg-page rounded-xl border border-border space-y-1.5">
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
                  url: odometerData.endOdometerPhotoKey!,
                })
              }
              className="text-[11px] text-primary hover:text-primary-dark font-medium flex items-center gap-1 cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              <span>View End Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* Distance Comparison & Variance */}
      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
          <span className="text-[10px] font-semibold text-text-muted uppercase block">Odometer Dist</span>
          <p className="text-sm font-bold text-text mt-0.5">
            {odometerData.odometerDistanceKm != null
              ? `${odometerData.odometerDistanceKm.toFixed(1)} km`
              : '—'}
          </p>
        </div>

        <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
          <span className="text-[10px] font-semibold text-text-muted uppercase block">GPS Dist</span>
          <p className="text-sm font-bold text-text mt-0.5">
            {odometerData.gpsDistanceKm != null ? `${odometerData.gpsDistanceKm.toFixed(1)} km` : 'Missing'}
          </p>
        </div>

        <div
          className={`p-2.5 rounded-xl border ${
            isHighVariance
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span className="text-[10px] font-semibold uppercase block">Variance</span>
          <p className="text-sm font-bold mt-0.5">
            {discrepancy != null ? `${discrepancy.toFixed(1)}%` : 'N/A'}
          </p>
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
              <span className="font-bold block">Distance Variance Exceeds SLA Threshold (&gt; 10%)</span>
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
              Resolved at: {new Date(odometerData.resolvedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}

      {/* Resolve Modal */}
      {isResolveModalOpen && (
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
      {previewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setPreviewPhoto(null)}
          />
          <div className="relative bg-surface rounded-2xl max-w-lg w-full p-4 z-10 space-y-3 shadow-2xl border border-border">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-bold text-text">{previewPhoto.title}</span>
              <button
                onClick={() => setPreviewPhoto(null)}
                className="text-text-muted hover:text-text cursor-pointer p-1"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-black/10 flex items-center justify-center min-h-[220px]">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="max-h-[360px] w-auto object-contain"
                onError={(e) => {
                  // Fallback for mock/placeholder S3 keys
                  (e.target as HTMLElement).style.display = 'none'
                  const parent = (e.target as HTMLElement).parentElement
                  if (parent && !parent.querySelector('.photo-fallback')) {
                    const fallback = document.createElement('div')
                    fallback.className = 'photo-fallback p-6 text-center text-xs text-text-muted'
                    fallback.innerText = `Odometer Photo Key: ${previewPhoto.url}`
                    parent.appendChild(fallback)
                  }
                }}
              />
            </div>
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" onClick={() => setPreviewPhoto(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
