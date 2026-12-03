import React, { useState } from 'react'
import { Camera, CheckCircle2, ClipboardCheck, ImageIcon, KeyRound, ShieldCheck } from 'lucide-react'
import type { Trip, TripProofPhoto, TripVehicleAnglesProof } from '../Types'
import { TripPhotoLightbox } from './TripPhotoLightbox'

interface TripEvidenceGalleryCardProps {
  trip: Trip
}

interface GalleryItem {
  label: string
  photo: TripProofPhoto
}

const ANGLE_LABELS: Array<{ key: keyof TripVehicleAnglesProof; label: string }> = [
  { key: 'front', label: 'Front' },
  { key: 'back', label: 'Back' },
  { key: 'left', label: 'Left' },
  { key: 'right', label: 'Right' },
]

function normalizePhotoGroup(
  group: TripVehicleAnglesProof | TripProofPhoto[] | null | undefined,
  prefix: string,
): GalleryItem[] {
  if (!group) return []
  if (Array.isArray(group)) {
    return group.map((photo, index) => ({
      label: `${prefix} #${index + 1}`,
      photo,
    }))
  }
  const items: GalleryItem[] = []
  for (const { key, label } of ANGLE_LABELS) {
    const photo = group[key]
    if (photo) {
      items.push({ label, photo })
    }
  }
  return items
}

const PhotoThumb: React.FC<{
  title: string
  photo: TripProofPhoto
  onSelect: (item: { title: string; url: string; fallbackKey?: string }) => void
}> = ({ title, photo, onSelect }) => {
  const src = photo.viewUrl || photo.key
  return (
    <button
      type="button"
      onClick={() => onSelect({ title, url: src, fallbackKey: photo.key })}
      className="group relative rounded-xl border border-border bg-page overflow-hidden text-left hover:border-primary transition-all cursor-pointer"
    >
      <div className="aspect-video w-full bg-black/5 flex items-center justify-center overflow-hidden">
        {photo.viewUrl ? (
          <img
            src={photo.viewUrl}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 p-3 text-text-muted">
            <ImageIcon className="w-5 h-5" />
            <span className="text-[10px] font-mono truncate max-w-[140px]">{photo.key}</span>
          </div>
        )}
      </div>
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-surface border-t border-border">
        <span className="text-[11px] font-semibold text-text truncate">{title}</span>
        <span className="text-[10px] font-semibold text-primary shrink-0">View</span>
      </div>
    </button>
  )
}

export const TripEvidenceGalleryCard: React.FC<TripEvidenceGalleryCardProps> = ({ trip }) => {
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string; fallbackKey?: string } | null>(null)
  const evidence = trip.evidence

  const startVehicleItems = normalizePhotoGroup(evidence?.startVehiclePhotos, 'Start Angle')
  const closeVehicleItems = normalizePhotoGroup(evidence?.closeVehiclePhotos, 'Close Angle')
  const secondaryVehicleItems = normalizePhotoGroup(evidence?.secondaryVehiclePhotos, 'Secondary Vehicle')
  const backdatedItems = (evidence?.backdatedEvidencePhotos || []).map((photo, idx) => ({
    label: `Manual Evidence #${idx + 1}`,
    photo,
  }))

  const hasSelfies = Boolean(evidence?.startSelfie || evidence?.closeSelfie || trip.startSelfieVerified || trip.closeSelfieVerified)
  const hasAnyVehiclePhotos = startVehicleItems.length > 0 || closeVehicleItems.length > 0 || secondaryVehicleItems.length > 0 || backdatedItems.length > 0
  const handover = evidence?.handoverChecklist ?? trip.categoryView?.vehicleChangeDetails?.handoverChecklist ?? null
  const customChecklist = evidence?.customChecklistItems ?? trip.categoryView?.otherWorksDetails?.customChecklistItems ?? null
  const hasChecklists = Boolean(handover || (Array.isArray(customChecklist) && customChecklist.length > 0))

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <Camera className="w-4 h-4 text-primary" />
          Trip Proofs, Selfies &amp; Vehicle Inspection
        </h2>
        {trip.manualEvidence && (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 uppercase">
            Manual Evidence
          </span>
        )}
      </div>

      {/* Driver Selfies */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold text-text flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-primary" />
          Driver Verification Selfies
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-border bg-page space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-text">Start Trip Selfie</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  evidence?.startSelfie || trip.startSelfieVerified
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-600 border-gray-200'
                }`}
              >
                {evidence?.startSelfie || trip.startSelfieVerified ? 'Verified' : 'Pending'}
              </span>
            </div>
            {evidence?.startSelfie ? (
              <PhotoThumb title="Start Trip Selfie" photo={evidence.startSelfie} onSelect={setPreviewPhoto} />
            ) : (
              <p className="text-[11px] text-text-muted">No start selfie uploaded yet.</p>
            )}
          </div>

          <div className="p-3 rounded-xl border border-border bg-page space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-text">End / Close Selfie</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  evidence?.closeSelfie || trip.closeSelfieVerified
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-600 border-gray-200'
                }`}
              >
                {evidence?.closeSelfie || trip.closeSelfieVerified ? 'Verified' : 'Pending'}
              </span>
            </div>
            {evidence?.closeSelfie ? (
              <PhotoThumb title="End / Close Selfie" photo={evidence.closeSelfie} onSelect={setPreviewPhoto} />
            ) : (
              <p className="text-[11px] text-text-muted">No close selfie uploaded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Vehicle Inspection Angles */}
      {hasAnyVehiclePhotos ? (
        <div className="space-y-4">
          {startVehicleItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-text">Start Vehicle Inspection Photos</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {startVehicleItems.map((item) => (
                  <PhotoThumb
                    key={`start-${item.label}-${item.photo.key}`}
                    title={`Start • ${item.label}`}
                    photo={item.photo}
                    onSelect={setPreviewPhoto}
                  />
                ))}
              </div>
            </div>
          )}

          {closeVehicleItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-text">Close / Drop Vehicle Inspection Photos</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {closeVehicleItems.map((item) => (
                  <PhotoThumb
                    key={`close-${item.label}-${item.photo.key}`}
                    title={`Close • ${item.label}`}
                    photo={item.photo}
                    onSelect={setPreviewPhoto}
                  />
                ))}
              </div>
            </div>
          )}

          {secondaryVehicleItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-text">Secondary Vehicle Photos (Vehicle Change)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {secondaryVehicleItems.map((item) => (
                  <PhotoThumb
                    key={`sec-${item.label}-${item.photo.key}`}
                    title={`Secondary • ${item.label}`}
                    photo={item.photo}
                    onSelect={setPreviewPhoto}
                  />
                ))}
              </div>
            </div>
          )}

          {backdatedItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-text">Offline / Physical Trip Evidence Photos</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {backdatedItems.map((item) => (
                  <PhotoThumb
                    key={`backdated-${item.label}-${item.photo.key}`}
                    title={item.label}
                    photo={item.photo}
                    onSelect={setPreviewPhoto}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : !hasSelfies ? (
        <p className="text-xs text-text-muted bg-page p-3 rounded-xl border border-border">
          Vehicle inspection photos and selfies will appear once the driver starts and completes the trip.
        </p>
      ) : (
        <p className="text-xs text-text-muted bg-page p-3 rounded-xl border border-border">
          No vehicle inspection photos logged for this trip yet.
        </p>
      )}

      {/* Handover & Custom Checklists */}
      {hasChecklists && (
        <div className="space-y-3 pt-3 border-t border-border">
          {handover && (
            <div className="p-3 bg-page rounded-xl border border-border space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-text flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-primary" />
                  Vehicle Handover Checklist
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    handover.keyHandoverConfirmed
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {handover.keyHandoverConfirmed ? 'Key Handover Confirmed' : 'Pending Key Handover'}
                </span>
              </div>
              {handover.notes && <p className="text-text-muted italic">{handover.notes}</p>}
            </div>
          )}

          {Array.isArray(customChecklist) && customChecklist.length > 0 && (
            <div className="p-3 bg-page rounded-xl border border-border space-y-2 text-xs">
              <span className="font-bold text-text flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5 text-primary" />
                Work Type Checklist ({customChecklist.length})
              </span>
              <ul role="list" aria-label="Work Type Checklist" className="divide-y divide-border">
                {customChecklist.map((item) => (
                  <li key={item.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-text wrap-anywhere">{item.label}</span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.completed
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {item.completed && <CheckCircle2 className="w-3 h-3" />}
                        {item.completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                    {item.value != null && item.value !== '' && (
                      <dl className="rounded-lg border border-border bg-surface px-3 py-2">
                        <dt className="text-[11px] font-medium text-text-muted">Driver response</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap wrap-anywhere text-sm text-text">{item.value}</dd>
                      </dl>
                    )}
                    {item.photo?.viewUrl && (
                      <div className="w-full max-w-48">
                        <PhotoThumb title={item.label} photo={item.photo} onSelect={setPreviewPhoto} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <TripPhotoLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  )
}
