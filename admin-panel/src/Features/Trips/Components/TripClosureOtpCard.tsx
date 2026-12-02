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
      <div className="bg-surface border border-border rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
          <ShieldOff className="w-4 h-4 text-slate-500" />
          <span>Closure Verification</span>
        </div>
        <p className="text-xs font-medium text-text-muted">
          OTP closure is not required for this Other Works trip.
        </p>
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
    <div className="bg-surface border border-purple-200 rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold text-text uppercase tracking-wider flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-primary" />
          {label}
        </h2>
        <span className="text-[10px] font-semibold text-primary bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200 uppercase">
          6-Digit PIN
        </span>
      </div>

      <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl flex items-center justify-between gap-3">
        <span className="font-mono text-2xl font-bold tracking-[0.25em] text-primary">
          {otp}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-primary bg-white border border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
