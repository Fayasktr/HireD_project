import React, { useState } from 'react'
import { Check, Copy, KeyRound, ShieldOff } from 'lucide-react'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import type { Trip } from '../Types'

interface TripClosureOtpCardProps {
  trip: Trip
}

function resolveOtpLabelAndValue(trip: Trip): { label: string; otp: string | null } {
  const isB2c =
    trip.entityType === 'B2C' ||
    trip.b2cType != null ||
    trip.b2cDetail != null ||
    trip.categoryView?.entityType === 'B2C'

  if (isB2c) {
    return {
      label: 'Customer Link OTP',
      otp:
        trip.b2cLinkOtp ||
        trip.categoryView?.b2cDetails?.b2cLinkOtp ||
        trip.otpCode ||
        null,
    }
  }

  switch (trip.category) {
    case 'RETURN':
      return {
        label: 'Yard Receiver OTP',
        otp:
          trip.yardReceiverOtp ||
          trip.categoryView?.returnDetails?.yardReceiverOtp ||
          trip.otpCode ||
          null,
      }
    case 'VEHICLE_CHANGE':
      return {
        label: 'Receiver Handover OTP',
        otp: trip.otpCode || null,
      }
    case 'OTHER_WORKS':
      return {
        label: 'Work Closure OTP',
        otp: trip.otpCode || null,
      }
    case 'DELIVERY':
    default:
      return {
        label: 'Delivery Closure OTP',
        otp: trip.otpCode || null,
      }
  }
}

export const TripClosureOtpCard: React.FC<TripClosureOtpCardProps> = ({ trip }) => {
  const { hasRole } = usePermission()
  const [copied, setCopied] = useState(false)

  if (!hasRole('SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE')) {
    return null
  }

  const otpRequired = trip.otpRequired ?? trip.categoryView?.otpRequired ?? true
  const { label, otp } = resolveOtpLabelAndValue(trip)

  if (otpRequired === false) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-50 border border-border text-xs font-medium text-text-muted">
        <ShieldOff className="w-4 h-4 text-slate-500 shrink-0" />
        <span>OTP closure is not required for this Other Works trip.</span>
      </div>
    )
  }

  if (!otp) {
    return null
  }

  const handleCopy = () => {
    void navigator.clipboard?.writeText(otp)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-purple-50/80 border border-purple-200 rounded-2xl">
      <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider">
        <KeyRound className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-base font-bold tracking-[0.2em] text-text bg-white px-2.5 py-0.5 rounded-lg border border-purple-200">
          {otp}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-primary bg-white border border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-600" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
