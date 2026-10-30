import React, { useState } from 'react'
import {
  X,
  CreditCard,
  ShieldCheck,
  Calendar,
  Clock,
  XCircle,
  AlertTriangle,
  Eye,
  FileText,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { SuspendDriverModal } from './SuspendDriverModal'
import { ReactivateDriverModal } from './ReactivateDriverModal'
import { DocumentViewerModal } from './DocumentViewerModal'
import {
  useDriverBankDetails,
  useReviewDriverBank,
  useOnboardingDocuments,
  useDriverAvailability,
} from '../Hooks/UseDriverQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Driver, DriverDocumentItem, DriverDocumentStatus } from '../Types'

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
  const { data: onboardingData } = useOnboardingDocuments(driver?.id || '', {
    enabled: isOpen && Boolean(driver?.id),
  })
  const { data: availabilityData, isLoading: isAvailabilityLoading } = useDriverAvailability(
    driver?.id || '',
    {
      enabled: isOpen && Boolean(driver?.id),
    }
  )
  const reviewBankMutation = useReviewDriverBank()

  if (!isOpen || !driver) return null

  const displayName =
    driver.fullName ||
    (driver as { name?: string }).name ||
    (driver as { driverName?: string }).driverName ||
    driver.driverCode ||
    'Driver'

  const isSuspended = driver.status === 'SUSPENDED'
  const bankVerificationStatus = bankDetails?.verificationStatus

  const effectiveDocuments = onboardingData?.documents?.length
    ? onboardingData.documents
    : (driver.documents || [])

  const effectiveAccountNumber =
    bankDetails?.accountNumber ||
    onboardingData?.bankAccount?.accountNumber ||
    (typeof driver.bankAccountNumber === 'string' && driver.bankAccountNumber.trim().length > 0
      ? driver.bankAccountNumber
      : null)

  const effectiveAccountHolder =
    bankDetails?.accountHolderName ||
    onboardingData?.bankAccount?.accountHolderName ||
    driver.bankAccountName ||
    displayName

  const effectiveIfsc =
    bankDetails?.ifscCode ||
    onboardingData?.bankAccount?.ifscCode ||
    driver.bankIfscCode ||
    null

  const effectiveBankName =
    (bankDetails as { bankName?: string | null })?.bankName ||
    onboardingData?.bankAccount?.bankName ||
    (driver as { bankName?: string }).bankName ||
    null

  let passbookDoc: DriverDocumentItem | null =
    effectiveDocuments.find(
      (d) => d.documentType === 'PASSBOOK' || d.documentType.toUpperCase().includes('PASSBOOK')
    ) || null

  if (!passbookDoc && onboardingData?.bankDocument) {
    passbookDoc = {
      id: onboardingData.bankDocument.id,
      documentType: 'PASSBOOK',
      side: onboardingData.bankDocument.side || 'SINGLE',
      status: (onboardingData.bankDocument.status as DriverDocumentStatus) || 'APPROVED',
      originalFileName: onboardingData.bankDocument.originalFileName || 'bank_passbook.jpg',
      contentType: onboardingData.bankDocument.contentType || 'image/jpeg',
      sizeBytes: onboardingData.bankDocument.sizeBytes || null,
      submittedAt: onboardingData.bankDocument.submittedAt || null,
      reviewedAt: onboardingData.bankDocument.reviewedAt || null,
      rejectionReason: onboardingData.bankDocument.rejectionReason || null,
      viewUrl: onboardingData.bankDocument.viewUrl || bankDetails?.passbookImageUrl || null,
    }
  } else if (
    !passbookDoc &&
    (bankDetails?.passbookImageUrl || bankDetails?.passbookDocumentStatus || effectiveAccountNumber)
  ) {
    passbookDoc = {
      id: 'passbook-doc',
      documentType: 'PASSBOOK',
      side: 'SINGLE',
      status: (bankDetails?.passbookDocumentStatus as DriverDocumentStatus) || (bankVerificationStatus as DriverDocumentStatus) || 'APPROVED',
      originalFileName: 'bank_passbook.jpg',
      contentType: 'image/jpeg',
      sizeBytes: null,
      submittedAt: null,
      reviewedAt: null,
      rejectionReason: null,
      viewUrl: bankDetails?.passbookImageUrl || null,
    }
  }

  const hasPassbookInDocs = effectiveDocuments.some(
    (d) => d.documentType === 'PASSBOOK' || d.documentType.toUpperCase().includes('PASSBOOK')
  )
  const allKycDocs = !hasPassbookInDocs && passbookDoc
    ? [...effectiveDocuments, passbookDoc]
    : effectiveDocuments

  const effectiveUnavailableDates =
    availabilityData?.unavailableDates && availabilityData.unavailableDates.length > 0
      ? availabilityData.unavailableDates
      : driver.unavailableDates || []

  const effectiveTripAssignedDates =
    availabilityData?.tripAssignedDates && availabilityData.tripAssignedDates.length > 0
      ? availabilityData.tripAssignedDates
      : driver.tripAssignedDates || []

  const approvedDocsCount = allKycDocs.filter(
    (d) => d.status === 'APPROVED' || (d.status as string) === 'VERIFIED'
  ).length

  const renderDocStatusBadge = (status: string) => {
    const norm = (status || '').toUpperCase()
    if (norm === 'APPROVED' || norm === 'VERIFIED') {
      return (
        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          Verified
        </span>
      )
    }
    if (norm === 'REJECTED') {
      return (
        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <XCircle className="w-3 h-3 text-rose-600" />
          Rejected
        </span>
      )
    }
    if (
      norm === 'PENDING_REVIEW' ||
      norm === 'UPLOADED' ||
      norm === 'RE_UPLOADED' ||
      norm === 'UNDER_REVIEW'
    ) {
      return (
        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <Clock className="w-3 h-3 text-amber-600" />
          Pending Review
        </span>
      )
    }
    return (
      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
        Not Uploaded
      </span>
    )
  }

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
        className="fixed top-0 right-0 bottom-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border flex items-start justify-between bg-surface shrink-0 gap-3">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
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
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200 shrink-0">
                  {driver.driverCode}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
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
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-text mt-1 truncate">{displayName}</h2>
              <p className="text-xs text-text-muted mt-0.5 font-mono truncate">
                {driver.phone} {driver.email ? `• ${driver.email}` : ''}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-text-muted hover:text-text hover:bg-page rounded-xl transition-colors cursor-pointer shrink-0"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border bg-gray-50/70 px-4 sm:px-6 overflow-x-auto scrollbar-none shrink-0">
          {[
            { id: 'OVERVIEW', label: 'Profile' },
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
              <div className="grid grid-cols-2 gap-3">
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
                    <span className="text-text-muted">Document status:</span>
                    <p className="font-medium text-text mt-0.5">
                      {String(
                        bankDetails?.passbookDocumentStatus ||
                          bankVerificationStatus ||
                          passbookDoc?.status ||
                          'PENDING_REVIEW'
                      ).replace(/_/g, ' ')}
                    </p>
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
                  {approvedDocsCount}/7 Verified
                </span>
              </div>

              {allKycDocs && allKycDocs.length > 0 ? (
                <div className="space-y-3">
                  {allKycDocs.map((doc) => {
                    const isPassbook =
                      doc.documentType === 'PASSBOOK' ||
                      doc.documentType.toUpperCase().includes('PASSBOOK')

                    if (isPassbook) {
                      return (
                        <div
                          key={doc.id || 'passbook'}
                          className="p-4 bg-surface border border-border rounded-xl space-y-3 text-xs shadow-2xs hover:border-primary/30 transition-all"
                        >
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              <span className="font-bold text-text text-sm">
                                Bank Passbook ({doc.side || 'SINGLE'})
                              </span>
                              {renderDocStatusBadge(doc.status)}
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setViewingDoc(doc)
                                setIsDocModalOpen(true)
                              }}
                              className="text-xs font-semibold hover:bg-purple-50 hover:text-primary hover:border-purple-200 cursor-pointer shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5 mr-1 text-primary" />
                              View Details
                            </Button>
                          </div>

                          {/* Bank details displayed above the passbook image */}
                          <div className="p-3 bg-page rounded-xl border border-border grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-text-muted text-[11px] block font-medium">Account Number:</span>
                              <span className="font-mono font-bold text-text mt-0.5 block">
                                {effectiveAccountNumber || 'Not provided'}
                              </span>
                            </div>
                            <div>
                              <span className="text-text-muted text-[11px] block font-medium">Account Holder:</span>
                              <span className="font-medium text-text mt-0.5 block truncate">
                                {effectiveAccountHolder || 'Not provided'}
                              </span>
                            </div>
                            <div>
                              <span className="text-text-muted text-[11px] block font-medium">IFSC Code:</span>
                              <span className="font-mono font-medium text-text mt-0.5 block">
                                {effectiveIfsc || 'Not provided'}
                              </span>
                            </div>
                            {effectiveBankName && (
                              <div>
                                <span className="text-text-muted text-[11px] block font-medium">Bank Name:</span>
                                <span className="font-medium text-text mt-0.5 block">
                                  {effectiveBankName}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    }

                    return (
                      <div
                        key={doc.id || `${doc.documentType}_${doc.side}`}
                        className="p-3.5 sm:p-4 bg-surface border border-border rounded-xl flex items-center justify-between gap-3 text-xs shadow-2xs hover:border-primary/30 transition-all"
                      >
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="font-bold text-text text-sm">
                            {doc.documentType.replace(/_/g, ' ')} ({doc.side})
                          </span>
                          {renderDocStatusBadge(doc.status)}
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setViewingDoc(doc)
                            setIsDocModalOpen(true)
                          }}
                          className="text-xs font-semibold hover:bg-purple-50 hover:text-primary hover:border-purple-200 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1 text-primary" />
                          View Details
                        </Button>
                      </div>
                    )
                  })}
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

              {isAvailabilityLoading && !effectiveUnavailableDates.length && !effectiveTripAssignedDates.length ? (
                <div className="p-6 bg-surface rounded-xl border border-border text-center text-xs text-text-muted">
                  Loading driver availability schedule...
                </div>
              ) : (
                <>
                  {/* Unavailable / Off-duty Dates */}
                  <div className="p-4 bg-surface rounded-xl border border-border space-y-3">
                    <span className="text-xs font-bold text-text block">
                      Marked Unavailable / Leave Dates:
                    </span>
                    {effectiveUnavailableDates.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {effectiveUnavailableDates.map((date) => (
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
                    {effectiveTripAssignedDates.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {effectiveTripAssignedDates.map((date) => (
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
                </>
              )}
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
                className="!bg-[#DC2626] hover:!bg-[#B91C1C] active:!bg-[#991B1B] !text-white font-semibold px-4 cursor-pointer shadow-xs border-transparent"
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
        bankDetails={{
          accountNumber: effectiveAccountNumber,
          accountHolderName: effectiveAccountHolder,
          ifscCode: effectiveIfsc,
          bankName: effectiveBankName,
        }}
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false)
          setViewingDoc(null)
        }}
      />
    </>
  )
}
