import React, { useState } from 'react'
import { STAFF_ROLES } from '@/Lib/Constants'
import {
  KeyRound,
  Copy,
  Check,
  Star,
  FileCheck2,
  Receipt,
  User,
  ShieldCheck,
  Phone,
  Mail,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Modal } from '@/Components/Ui/Modal'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useB2COtpLink, useGenerateB2CInvoice } from '../Hooks/UseB2CQueries'
import { B2CInvoiceModal } from './B2CInvoiceModal'
import { toast } from '@/Store/UseToastStore'
import type { Trip, B2CInvoiceResponse } from '../Types'

interface TripB2CDetailsCardProps {
  trip: Trip
}

export const TripB2CDetailsCard: React.FC<TripB2CDetailsCardProps> = ({ trip }) => {
  const currentAdmin = useAuthStore((s) => s.admin)

  const canViewOtp =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === STAFF_ROLES.SUPER_ADMIN ||
    currentAdmin?.role === STAFF_ROLES.ADMIN

  const canGenerateInvoice =
    Boolean(currentAdmin?.isSuperAdmin) ||
    currentAdmin?.role === STAFF_ROLES.SUPER_ADMIN ||
    currentAdmin?.role === STAFF_ROLES.ADMIN ||
    currentAdmin?.role === STAFF_ROLES.ACCOUNTS

  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [generatedInvoice, setGeneratedInvoice] = useState<B2CInvoiceResponse | null>(null)
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false)

  const { data: otpData, isLoading: isLoadingOtp } = useB2COtpLink(
    trip.id,
    isOtpModalOpen && canViewOtp
  )
  const generateInvoiceMutation = useGenerateB2CInvoice()

  const b2cDetail = trip.b2cDetail
  const isCompleted = trip.status === 'COMPLETED'
  const isInvoiced = Boolean(b2cDetail?.invoicedAt)

  const handleCopyLink = () => {
    if (otpData?.trackingUrl) {
      navigator.clipboard.writeText(otpData.trackingUrl)
      setCopiedLink(true)
      toast.success('Tracking link copied to clipboard')
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  const handleGenerateInvoice = async () => {
    try {
      const invoice = await generateInvoiceMutation.mutateAsync(trip.id)
      setGeneratedInvoice(invoice)
      setIsInvoiceModalOpen(true)
      toast.success(`Invoice ${invoice.invoiceNumber} generated successfully`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate B2C invoice'
      toast.error(msg)
    }
  }

  return (
    <div className="p-4 bg-surface border border-purple-200 rounded-2xl space-y-4 shadow-2xs">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-purple-100 text-purple-800 border border-purple-300">
            B2C Retail Trip
          </span>
          <span className="text-[11px] font-semibold text-text-muted uppercase font-mono">
            {trip.b2cType === 'ROUND_TRIP' ? 'Round Trip (FR-806)' : 'One Way'}
          </span>
        </div>

        {isInvoiced && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
            <FileCheck2 className="w-3 h-3" />
            Invoiced
          </span>
        )}
      </div>

      {/* Customer Contact Card */}
      <div className="space-y-2 text-xs">
        <h4 className="font-bold text-text flex items-center gap-1.5 uppercase text-[11px] tracking-wider text-text-muted">
          <User className="w-3.5 h-3.5 text-primary" />
          Customer Information
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-page rounded-xl border border-border">
          <div>
            <span className="text-[10px] text-text-muted uppercase block">Customer Name</span>
            <p className="font-bold text-text mt-0.5">
              {b2cDetail?.customerName || trip.contactPersonName || 'Retail Customer'}
            </p>
          </div>

          <div>
            <span className="text-[10px] text-text-muted uppercase block">Primary Mobile</span>
            <p className="font-mono font-medium text-text mt-0.5 flex items-center gap-1">
              <Phone className="w-3 h-3 text-text-muted" />
              {b2cDetail?.customerPhone || trip.contactPersonPhone}
            </p>
          </div>

          {b2cDetail?.customerEmail && (
            <div>
              <span className="text-[10px] text-text-muted uppercase block">Email Address</span>
              <p className="text-text mt-0.5 flex items-center gap-1 truncate" title={b2cDetail.customerEmail}>
                <Mail className="w-3 h-3 text-text-muted shrink-0" />
                <span className="truncate">{b2cDetail.customerEmail}</span>
              </p>
            </div>
          )}

          {b2cDetail?.extraContactPhone && (
            <div>
              <span className="text-[10px] text-text-muted uppercase block">Alternate Phone</span>
              <p className="font-mono text-text mt-0.5 flex items-center gap-1">
                <Phone className="w-3 h-3 text-text-muted" />
                {b2cDetail.extraContactPhone}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Customer Feedback & Star Rating (FR-833, FR-834) */}
      <div className="space-y-1.5 text-xs">
        <h4 className="font-bold text-text flex items-center gap-1.5 uppercase text-[11px] tracking-wider text-text-muted">
          <Star className="w-3.5 h-3.5 text-amber-500" />
          Customer Rating & Feedback (FR-834)
        </h4>

        {b2cDetail?.customerRating ? (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center text-amber-500">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-3.5 h-3.5 ${
                      star <= (b2cDetail.customerRating || 0)
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>
              <span className="font-bold text-amber-900 text-xs">
                {b2cDetail.customerRating}.0 / 5.0
              </span>
            </div>
            {b2cDetail.customerFeedback && (
              <p className="text-xs text-text italic mt-1 bg-white/70 p-2 rounded-lg border border-amber-200">
                "{b2cDetail.customerFeedback}"
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-text-muted italic bg-page p-2.5 rounded-xl border border-border">
            Customer rating and feedback pending trip completion.
          </p>
        )}
      </div>

      {/* Actions: View OTP Link & Generate Invoice */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border">
        {/* Dynamic OTP & Tracking Link (FR-807) */}
        {canViewOtp ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsOtpModalOpen(true)}
            className="text-xs flex items-center gap-1.5 border-purple-300 text-primary hover:bg-purple-50"
          >
            <KeyRound className="w-3.5 h-3.5 text-primary" />
            <span>Customer OTP & Tracking (FR-807)</span>
          </Button>
        ) : null}

        {/* Generate Invoice (FR-1201) */}
        {isCompleted && !isInvoiced && canGenerateInvoice && (
          <Button
            type="button"
            size="sm"
            onClick={handleGenerateInvoice}
            disabled={generateInvoiceMutation.isPending}
            className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{generateInvoiceMutation.isPending ? 'Generating...' : 'Generate B2C Invoice'}</span>
          </Button>
        )}
      </div>

      {/* OTP & Tracking Link Modal */}
      {isOtpModalOpen && (
        <Modal
          isOpen={isOtpModalOpen}
          onClose={() => setIsOtpModalOpen(false)}
          title="Customer Tracking & OTP Link (FR-807)"
          description="Dynamic verification link sent to customer for live tracking and destination OTP closure."
          className="max-w-md"
        >
          <div className="space-y-4">
            {isLoadingOtp ? (
              <div className="h-28 bg-page rounded-xl animate-pulse" />
            ) : otpData ? (
              <div className="space-y-3">
                {/* OTP Code Card */}
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl text-center space-y-1">
                  <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                    Dropoff Closure OTP
                  </span>
                  <div className="text-3xl font-mono font-extrabold text-primary tracking-widest">
                    {otpData.otp || '••••'}
                  </div>
                  <p className="text-[11px] text-text-muted">
                    Customer provides this 4-digit OTP to the driver to complete the trip.
                  </p>
                </div>

                {/* Tracking URL */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text block">
                    Customer Live Tracking Link
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={otpData.trackingUrl}
                      className="w-full text-xs font-mono bg-page border border-border rounded-lg px-2.5 py-2 text-text select-all"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyLink}
                      className="shrink-0 h-9 px-3 flex items-center gap-1 text-xs"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-text-muted" />
                          <span>Copy</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    Per PRD FR-807, there is no public customer portal. The customer accesses
                    live status and OTP via this dynamic link.
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200">
                Failed to retrieve OTP link details.
              </p>
            )}

            <div className="flex justify-end pt-2 border-t border-border">
              <Button variant="secondary" size="sm" onClick={() => setIsOtpModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Invoice Viewer Modal */}
      {isInvoiceModalOpen && generatedInvoice && (
        <B2CInvoiceModal
          isOpen={isInvoiceModalOpen}
          onClose={() => setIsInvoiceModalOpen(false)}
          invoice={generatedInvoice}
        />
      )}
    </div>
  )
}
