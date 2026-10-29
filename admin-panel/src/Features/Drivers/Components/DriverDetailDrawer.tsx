import React, { useState } from 'react'
import {
  X,
  Car,
  CreditCard,
  ShieldCheck,
  Calendar,
  Clock,
  Star,
  XCircle,
  AlertTriangle,
  Eye,
  ExternalLink,
  FileText,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { SuspendDriverModal } from './SuspendDriverModal'
import { ReactivateDriverModal } from './ReactivateDriverModal'
import { DocumentViewerModal } from './DocumentViewerModal'
import { useDriverBankDetails, useReviewDriverBank } from '../Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Driver, DriverDocumentItem } from '../Types'

interface DriverDetailDrawerProps {
  driver: Driver | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (driver?: Driver) => void
}

export const DriverDetailDrawer: React.FC<DriverDetailDrawerProps> = ({
  driver,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'KYC' | 'CALENDAR'>('OVERVIEW')
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false)
  const [isReactivateModalOpen, setIsReactivateModalOpen] = useState(false)
  const [viewingDoc, setViewingDoc] = useState<DriverDocumentItem | null>(null)
  const [isDocModalOpen, setIsDocModalOpen] = useState(false)

  const { data: bankDetails } = useDriverBankDetails(driver?.id || '', {
    enabled: isOpen && Boolean(driver?.id),
  })
  const reviewBankMutation = useReviewDriverBank()

  if (!isOpen || !driver) return null

  const isSuspended = driver.status === 'SUSPENDED'
  const bankVerificationStatus = bankDetails?.verificationStatus

  const displayName =
    driver.fullName ||
    (driver as { name?: string }).name ||
    (driver as { driverName?: string }).driverName ||
    driver.driverCode ||
    'Driver'

  const initials = (displayName.trim() || 'DR').slice(0, 2).toUpperCase()

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className="fixed top-0 right-0 bottom-0 w-full max-w-lg bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border flex items-start justify-between bg-surface shrink-0">
          <div className="flex items-start gap-4">
            <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-primary text-white font-bold text-base flex items-center justify-center shadow-xs shrink-0">
              {driver.profileImageUrl ? (
                <img
                  src={driver.profileImageUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                    const fallback = e.currentTarget.parentElement?.querySelector('.driver-detail-fallback') as HTMLElement | null
                    if (fallback) fallback.classList.remove('hidden')
                  }}
                />
              ) : null}
              <span className={`driver-detail-fallback ${driver.profileImageUrl ? 'hidden' : 'block'}`}>
                {initials}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                  {driver.driverCode}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                    driver.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : driver.status === 'SUSPENDED'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {(driver.status || 'UNKNOWN').replace(/_/g, ' ')}
                </span>
                {driver.isOnline && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-text mt-1">{displayName}</h2>
              <p className="text-xs text-text-muted mt-0.5 font-mono">
                {driver.phone} {driver.email ? `• ${driver.email}` : ''}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-text-muted hover:text-text hover:bg-page rounded-xl transition-colors cursor-pointer"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border bg-gray-50/70 px-4 sm:px-6 overflow-x-auto scrollbar-none shrink-0">
          {[
            { id: 'OVERVIEW', label: 'Profile & Vehicle' },
            { id: 'KYC', label: 'KYC Documents' },
            { id: 'CALENDAR', label: 'Availability & Shifts' },
          ].map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`py-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-text-muted hover:text-text'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              {/* Quick Stat Tiles */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-center">
                  <span className="text-[10px] font-semibold uppercase text-text-muted">Rating</span>
                  <p className="text-lg font-bold text-amber-600 flex items-center justify-center gap-1 mt-0.5">
                    <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                    {driver.rating !== undefined && driver.rating !== null ? driver.rating.toFixed(1) : '—'}
                  </p>
                </div>
                <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-center">
                  <span className="text-[10px] font-semibold uppercase text-text-muted">Total Trips</span>
                  <p className="text-lg font-bold text-text mt-0.5">{driver.totalTrips || 0}</p>
                </div>
                <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-center">
                  <span className="text-[10px] font-semibold uppercase text-text-muted">Wallet Balance</span>
                  <p className="text-lg font-bold text-primary mt-0.5">
                    ₹{driver.walletBalance?.toLocaleString('en-IN') || '0'}
                  </p>
                </div>
              </div>

              {/* Suspension Banner if Suspended */}
              {isSuspended && driver.suspensionReason && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-950 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-rose-900">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    Account Suspended on {driver.suspendedAt ? new Date(driver.suspendedAt).toLocaleDateString('en-IN') : 'Recent'}
                  </div>
                  <p className="text-rose-800">{driver.suspensionReason}</p>
                </div>
              )}

              {/* Vehicle Specifications */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                  <Car className="w-4 h-4 text-gray-400" />
                  Assigned Fleet Vehicle
                </h3>
                <div className="p-4 bg-surface rounded-xl border border-border grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-text-muted">Vehicle Type:</span>
                    <p className="font-bold text-text mt-0.5">{driver.vehicleType || '—'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Vehicle Registration:</span>
                    <p className="font-mono font-bold text-primary mt-0.5">{driver.vehicleNumber || '—'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Model Specification:</span>
                    <p className="font-medium text-text mt-0.5">{driver.vehicleModel || '—'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Location Preference:</span>
                    <p className="font-medium text-text mt-0.5">{[driver.district, driver.pincode].filter(Boolean).join(', ') || '—'}</p>
                  </div>
                </div>
              </div>

              {/* Banking & Settlement */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-gray-400" />
                  Direct Settlement Details
                </h3>
                <div className="p-4 bg-surface rounded-xl border border-border grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-text-muted">Bank Account Name:</span>
                    <p className="font-medium text-text mt-0.5">
                      {bankDetails?.accountHolderName || driver.bankAccountName || displayName}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">Account Number:</span>
                    <p className="font-mono font-bold text-text mt-0.5">
                      {bankDetails?.accountNumber ||
                        (typeof driver.bankAccountNumber === 'string' &&
                        driver.bankAccountNumber.length > 0
                          ? `•••• •••• ${driver.bankAccountNumber.slice(-4)}`
                          : 'Not provided')}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">IFSC Code:</span>
                    <p className="font-mono font-medium text-text mt-0.5">
                      {bankDetails?.ifscCode || driver.bankIfscCode || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">Bank verification:</span>
                    <p className="font-medium text-text mt-0.5">
                      {(bankVerificationStatus || 'PENDING_REVIEW').replace(/_/g, ' ')}
                    </p>
                    {bankDetails?.passbookDocumentStatus && (
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Passbook:{' '}
                        {String(bankDetails.passbookDocumentStatus).replace(/_/g, ' ')}
                      </p>
                    )}
                  </div>
                  {bankVerificationStatus &&
                    bankVerificationStatus !== 'APPROVED' &&
                    bankVerificationStatus !== 'UNDER_REVIEW' && (
                      <div className="col-span-2 flex flex-wrap gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={reviewBankMutation.isPending}
                          onClick={async () => {
                            try {
                              await reviewBankMutation.mutateAsync({
                                driverId: driver.id,
                                payload: { status: 'UNDER_REVIEW' },
                              })
                              toast.success('Bank review started')
                              onSuccess?.()
                            } catch (err) {
                              toast.error(getApiErrorMessage(err, 'Could not start bank review'))
                            }
                          }}
                        >
                          Start review
                        </Button>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          disabled={reviewBankMutation.isPending}
                          onClick={async () => {
                            try {
                              await reviewBankMutation.mutateAsync({
                                driverId: driver.id,
                                payload: { status: 'APPROVED' },
                              })
                              toast.success('Bank details approved')
                              onSuccess?.()
                            } catch (err) {
                              toast.error(getApiErrorMessage(err, 'Could not approve bank details'))
                            }
                          }}
                        >
                          Approve bank
                        </Button>
                      </div>
                    )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'KYC' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Verified KYC Document Compliance
                </h3>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  {driver.documents?.length || 0}/7 Verified
                </span>
              </div>

              {driver.documents && driver.documents.length > 0 ? (
                <div className="space-y-3">
                  {driver.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 bg-surface border border-border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs hover:border-primary/30 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-text text-sm">
                            {doc.documentType.replace(/_/g, ' ')} ({doc.side})
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            Verified
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-text-muted text-[11px] mt-1 font-mono">
                          <span className="truncate">{doc.originalFileName || 'Document'}</span>
                          {doc.sizeBytes && (
                            <span>• {(doc.sizeBytes / 1024).toFixed(0)} KB</span>
                          )}
                          {doc.reviewedAt && (
                            <span className="font-sans">• Approved {new Date(doc.reviewedAt).toLocaleDateString('en-IN')}</span>
                          )}
                        </div>
                      </div>

                      {/* Action buttons to view/inspect document */}
                      <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setViewingDoc(doc)
                            setIsDocModalOpen(true)
                          }}
                          className="text-xs font-semibold hover:bg-purple-50 hover:text-primary hover:border-purple-200 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1 text-primary" />
                          View Document
                        </Button>

                        {doc.viewUrl && (
                          <a
                            href={doc.viewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted hover:text-primary p-2 rounded-lg hover:bg-page transition-colors"
                            title="Open original file in new tab"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center p-8 bg-gray-50 rounded-xl border border-border text-text-muted space-y-2">
                  <FileText className="w-8 h-8 mx-auto text-gray-400" />
                  <p className="text-xs font-medium">No verified KYC documents attached to this driver profile.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'CALENDAR' && (
            <div className="space-y-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                Availability Schedule & Reserved Shifts
              </h3>

              {/* Unavailable / Off-duty Dates */}
              <div className="p-4 bg-surface rounded-xl border border-border space-y-3">
                <span className="text-xs font-bold text-text block">
                  Marked Unavailable / Leave Dates:
                </span>
                {driver.unavailableDates && driver.unavailableDates.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {driver.unavailableDates.map((date) => (
                      <span
                        key={date}
                        className="px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        {date}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted italic">
                    No off-duty dates declared. Driver is available for roster scheduling.
                  </p>
                )}
              </div>

              {/* Trip Assigned Dates */}
              <div className="p-4 bg-surface rounded-xl border border-border space-y-3">
                <span className="text-xs font-bold text-text block">
                  Upcoming Assigned Trip Departures:
                </span>
                {driver.tripAssignedDates && driver.tripAssignedDates.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {driver.tripAssignedDates.map((date) => (
                      <span
                        key={date}
                        className="px-2.5 py-1 bg-purple-50 text-primary border border-purple-200 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5"
                      >
                        <Clock className="w-3.5 h-3.5 text-primary" />
                        {date}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted italic">
                    No conflicting forward trips booked on calendar.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-border bg-surface shrink-0 flex flex-wrap items-center justify-between gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>

          <div className="flex items-center gap-3">
            {isSuspended ? (
              <Button
                onClick={() => setIsReactivateModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 cursor-pointer"
              >
                Reactivate Driver
              </Button>
            ) : (
              <Button
                variant="danger"
                onClick={() => setIsSuspendModalOpen(true)}
                className="font-semibold px-4 cursor-pointer"
              >
                Suspend Account
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Suspend Driver Modal */}
      <SuspendDriverModal
        driver={driver}
        isOpen={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        onSuccess={(updated) => {
          setIsSuspendModalOpen(false)
          onSuccess?.(updated)
        }}
      />

      {/* Reactivate Driver Modal */}
      <ReactivateDriverModal
        driver={driver}
        isOpen={isReactivateModalOpen}
        onClose={() => setIsReactivateModalOpen(false)}
        onSuccess={(updated) => {
          setIsReactivateModalOpen(false)
          onSuccess?.(updated)
        }}
      />

      {/* Verified Document Preview & Inspection Modal */}
      <DocumentViewerModal
        documentItem={viewingDoc}
        driverName={displayName}
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false)
          setViewingDoc(null)
        }}
      />
    </>
  )
}
