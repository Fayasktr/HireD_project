import React from 'react'
import { ArrowLeftRight, CheckSquare, Mail, Phone, ShieldCheck } from 'lucide-react'
import type { Trip } from '../Types'

interface TripCategoryDetailsCardProps {
  trip: Trip
  showAdditionalContact?: boolean
}

export const TripCategoryDetailsCard: React.FC<TripCategoryDetailsCardProps> = ({
  trip,
  showAdditionalContact = true,
}) => {
  const isB2C = trip.entityType === 'B2C' || trip.b2cDetail != null
  if (isB2C) return null

  const category = trip.category || 'DELIVERY'
  const categoryView = trip.categoryView
  const extraPhones = (trip.additionalPhones || []).filter(Boolean)
  const hasExtraContact = showAdditionalContact && (Boolean(trip.contactEmail) || extraPhones.length > 0)

  const checklist =
    categoryView?.otherWorksDetails?.customChecklistConfig ||
    trip.customChecklistConfig ||
    []

  const otpRequired =
    categoryView?.otherWorksDetails?.otpRequired ??
    categoryView?.otpRequired ??
    trip.otpRequired ??
    true

  return (
    <div className="space-y-4">
      {hasExtraContact && (
        <div className="p-4 bg-surface border border-border rounded-2xl space-y-2.5 text-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Additional Contact Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {trip.contactEmail && (
              <div className="flex items-center gap-2 text-text">
                <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate font-medium">{trip.contactEmail}</span>
              </div>
            )}
            {extraPhones.length > 0 && (
              <div className="flex items-center gap-2 text-text">
                <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="font-mono font-medium">{extraPhones.join(', ')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {category === 'OTHER_WORKS' && (
        <div className="p-4 bg-surface border border-border rounded-2xl space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-primary" />
              Other Works Configuration
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                otpRequired
                  ? 'bg-purple-50 text-primary border-purple-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {otpRequired ? 'OTP Required' : 'OTP Optional'}
            </span>
          </div>

          {checklist.length > 0 ? (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-text-muted uppercase">
                Custom Driver Checklist ({checklist.length})
              </span>
              <ul className="space-y-1.5">
                {checklist.map((item, idx) => (
                  <li
                    key={item.id || `step-${idx}`}
                    className="px-3 py-2 rounded-xl bg-page/60 border border-border flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-text min-w-0 truncate">{item.label}</span>
                    <span className="text-[10px] font-semibold uppercase text-text-muted shrink-0">
                      {item.required ? 'Required' : 'Optional'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-text-muted">No custom driver checklist configured for this trip.</p>
          )}
        </div>
      )}

      {category === 'VEHICLE_CHANGE' && (
        <div className="p-4 bg-surface border border-border rounded-2xl space-y-2.5 text-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-primary" />
            Vehicle Change Handover
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-2.5 rounded-xl bg-page/60 border border-border">
              <span className="text-[10px] font-medium text-text-muted uppercase">Primary Vehicle</span>
              <p className="font-bold text-text mt-0.5">
                {trip.vehicleName ? `${trip.vehicleName} (${trip.vehicleType})` : trip.vehicleType}
                {trip.vehicleNumber ? ` • ${trip.vehicleNumber}` : ''}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-page/60 border border-border">
              <span className="text-[10px] font-medium text-text-muted uppercase">Key Handover</span>
              <p className="font-bold text-text mt-0.5">
                {categoryView?.vehicleChangeDetails?.handoverChecklist?.keyHandoverConfirmed ||
                categoryView?.vehicleChangeDetails?.keyHandoverConfirmed
                  ? 'Confirmed'
                  : 'Pending'}
              </p>
            </div>
          </div>
          {categoryView?.vehicleChangeDetails?.handoverChecklist?.notes && (
            <p className="text-text-muted">
              Handover Notes: <span className="text-text">{categoryView.vehicleChangeDetails.handoverChecklist.notes}</span>
            </p>
          )}
        </div>
      )}

      {category === 'RETURN' && (
        <div className="p-4 bg-surface border border-border rounded-2xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Return Trip Details
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-primary border border-purple-200">
              {otpRequired ? 'Yard OTP Required' : 'OTP Optional'}
            </span>
          </div>
          {categoryView?.returnDetails && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categoryView.returnDetails.yardReceiverName && (
                <div className="p-2.5 rounded-xl bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Yard Receiver</span>
                  <p className="font-bold text-text mt-0.5">
                    {categoryView.returnDetails.yardReceiverName}
                    {categoryView.returnDetails.yardReceiverPhone
                      ? ` (${categoryView.returnDetails.yardReceiverPhone})`
                      : ''}
                  </p>
                </div>
              )}
              {categoryView.returnDetails.yardAddress && (
                <div className="p-2.5 rounded-xl bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Return Yard</span>
                  <p className="font-medium text-text mt-0.5">{categoryView.returnDetails.yardAddress}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
