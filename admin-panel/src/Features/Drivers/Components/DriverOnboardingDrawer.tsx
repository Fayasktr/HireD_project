import React, { useState } from 'react'
import {
  X,
  MapPin,
  Car,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Eye,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import {
  useApproveDocument,
  useActivateDriver,
  useOnboardingDocuments,
  useReviewOnboardingBankDocument,
} from '../Hooks/UseDriverQueries'
import { RejectDocumentModal } from './RejectDocumentModal'
import { DocumentViewerModal } from './DocumentViewerModal'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Driver, DriverDocumentItem, DriverDocumentType, DriverDocumentSide } from '../Types'

const ONBOARDING_TOTAL_REQUIRED = 7

interface DriverOnboardingDrawerProps {
  driver: Driver | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const REQUIRED_6_DOCUMENTS: Array<{
  type: DriverDocumentType
  side: DriverDocumentSide
  label: string
  description: string
}> = [
  {
    type: 'PCC',
    side: 'SINGLE',
    label: 'Police Clearance Certificate (PCC)',
    description: 'Official criminal background verification certificate',
  },
  {
    type: 'PAN',
    side: 'SINGLE',
    label: 'Permanent Account Number (PAN)',
    description: 'Income Tax Department PAN identification card',
  },
  {
    type: 'AADHAAR',
    side: 'FRONT',
    label: 'Aadhaar Card (Front Face)',
    description: 'UIDAI government photo identification (front)',
  },
  {
    type: 'AADHAAR',
    side: 'BACK',
    label: 'Aadhaar Card (Back / Address)',
    description: 'UIDAI residential address & QR code verification',
  },
  {
    type: 'DRIVING_LICENCE',
    side: 'FRONT',
    label: 'Commercial Driving Licence (Front)',
    description: 'Valid RTO motor driving licence card (front face)',
  },
  {
    type: 'DRIVING_LICENCE',
    side: 'BACK',
    label: 'Commercial Driving Licence (Back)',
    description: 'RTO vehicle endorsement categories & validity dates',
  },
]

export const DriverOnboardingDrawer: React.FC<DriverOnboardingDrawerProps> = ({
  driver,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [rejectModalDoc, setRejectModalDoc] = useState<DriverDocumentItem | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [viewingDoc, setViewingDoc] = useState<DriverDocumentItem | null>(null)
  const [isDocModalOpen, setIsDocModalOpen] = useState(false)

  const approveMutation = useApproveDocument()
  const activateMutation = useActivateDriver()
  const bankReviewMutation = useReviewOnboardingBankDocument()

  const { data: onboardingData } = useOnboardingDocuments(driver?.id || '', {
    enabled: isOpen && Boolean(driver?.id),
  })

  if (!isOpen || !driver) return null

  const activeDriver = onboardingData?.driver ?? driver
  const activeDocuments = onboardingData?.documents ?? activeDriver.documents ?? []
  const bankAccount = onboardingData?.bankAccount ?? null
  const bankDocument = onboardingData?.bankDocument ?? null
  const bankVerificationStatus = bankAccount?.verificationStatus ?? null
  const compliance = onboardingData?.compliance
  const isBankApproved =
    bankDocument?.status === 'APPROVED' && bankVerificationStatus === 'APPROVED'
  const isBankRejected =
    bankDocument?.status === 'REJECTED' || bankVerificationStatus === 'REJECTED'

  const bankStatusBadgeStyles: Record<string, string> = {
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
    UNDER_REVIEW: 'bg-sky-50 text-sky-700 border-sky-200',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  }

  // Find document item matching required slot
  const getDocSlot = (type: DriverDocumentType, side: DriverDocumentSide): DriverDocumentItem | undefined => {
    return activeDocuments.find((d) => d.documentType === type && d.side === side)
  }

  const kycApprovedCount = REQUIRED_6_DOCUMENTS.filter((slot) => {
    const doc = getDocSlot(slot.type, slot.side)
    return doc?.status === 'APPROVED'
  }).length

  const approvedCount =
    compliance?.approvedCount ?? kycApprovedCount + (isBankApproved ? 1 : 0)
  const totalRequired = compliance?.totalRequired ?? ONBOARDING_TOTAL_REQUIRED

  const all6Approved = kycApprovedCount === 6
  const isAlreadyActive = driver.status === 'ACTIVE'

  const handleApproveBank = async () => {
    setActionError(null)
    try {
      await bankReviewMutation.mutateAsync({
        driverId: driver.id,
        status: 'APPROVED',
      })
      toast.success('Bank details and passbook approved')
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to approve bank details.')
      setActionError(msg)
      toast.error(msg)
    }
  }

  const handleRejectBankClick = () => {
    if (!bankDocument) return
    setRejectModalDoc({
      id: bankDocument.id,
      documentType: 'PASSBOOK' as DriverDocumentType,
      side: 'SINGLE',
      status: String(bankDocument.status) as DriverDocumentItem['status'],
      originalFileName: bankDocument.originalFileName,
      contentType: bankDocument.contentType,
      sizeBytes: bankDocument.sizeBytes,
      submittedAt: bankDocument.submittedAt,
      reviewedAt: bankDocument.reviewedAt,
      rejectionReason: bankDocument.rejectionReason,
      viewUrl: bankDocument.viewUrl,
    })
  }

  const handleApproveDoc = async (type: DriverDocumentType, side: DriverDocumentSide) => {
    setActionError(null)
    try {
      await approveMutation.mutateAsync({
        driverId: driver.id,
        documentType: type,
        side,
      })
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to approve document.'); setActionError(msg); toast.error(msg);
    }
  }

  const handleActivateDriver = async () => {
    setActionError(null)
    try {
      await activateMutation.mutateAsync(driver.id)
      toast.success(`Driver ${driver.fullName || driver.driverCode} activated into fleet`)
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to activate driver account.'); setActionError(msg); toast.error(msg);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Container */}
      <aside
        className="fixed top-0 right-0 bottom-0 w-full max-w-2xl bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border flex items-start justify-between bg-surface shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200">
                {driver.driverCode}
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                  driver.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : driver.status === 'PENDING_REVIEW'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                {(driver.status || 'UNKNOWN').replace(/_/g, ' ')}
              </span>
            </div>
            <h2 className="text-xl font-bold text-text mt-2">{driver.fullName || 'Applicant Driver'}</h2>
            <p className="text-xs text-text-muted mt-0.5">
              KYC Document Verification Desk • Submitted on {new Date(driver.createdAt).toLocaleDateString('en-IN')}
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

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {actionError && (
            <Alert variant="error">
              {actionError}
            </Alert>
          )}

          {/* Quick Summary Strip: Vehicle & Preferred Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-gray-50/80 rounded-2xl border border-border text-xs">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-primary flex items-center justify-center shrink-0">
                <Car className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">Registered Vehicle</span>
                <p className="text-sm font-bold text-text">{driver.vehicleType || '—'}</p>
                <p className="font-mono text-xs text-text-muted">{driver.vehicleNumber || '—'} {driver.vehicleModel ? `• ${driver.vehicleModel}` : ''}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">Preferred Location</span>
                <p className="text-sm font-bold text-text">{driver.district || '—'}</p>
                <p className="text-xs text-text-muted">{[driver.locality, driver.pincode].filter(Boolean).join(', ') || '—'}</p>
              </div>
            </div>
          </div>

          {/* Bank payout verification (7th onboarding item) — submit dual-writes both tables */}
          {(bankAccount || bankDocument) && (
            <div className="p-4 bg-surface border border-border rounded-2xl space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  7. Bank account &amp; passbook
                </h3>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    bankStatusBadgeStyles[
                      isBankApproved
                        ? 'APPROVED'
                        : isBankRejected
                          ? 'REJECTED'
                          : bankVerificationStatus || 'PENDING_REVIEW'
                    ] || bankStatusBadgeStyles.PENDING_REVIEW
                  }`}
                >
                  {(isBankApproved
                    ? 'APPROVED'
                    : isBankRejected
                      ? 'REJECTED'
                      : bankVerificationStatus || 'PENDING_REVIEW'
                  ).replace(/_/g, ' ')}
                </span>
              </div>
              {bankAccount && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-text-muted">Account holder</span>
                    <p className="font-semibold text-text mt-0.5">
                      {bankAccount.accountHolderName || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">Account number</span>
                    <p className="font-mono font-semibold text-text mt-0.5">
                      {bankAccount.accountNumber || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">IFSC</span>
                    <p className="font-mono font-semibold text-text mt-0.5">
                      {bankAccount.ifscCode || '—'}
                    </p>
                  </div>
                </div>
              )}
              {bankDocument && (
                <p className="text-[11px] text-text-muted">
                  Passbook document status:{' '}
                  <strong className="text-text">
                    {String(bankDocument.status).replace(/_/g, ' ')}
                  </strong>
                </p>
              )}
              {(bankAccount?.rejectionReason || bankDocument?.rejectionReason) && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
                  <span className="font-bold">Rejection: </span>
                  {bankAccount?.rejectionReason || bankDocument?.rejectionReason}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                {isBankApproved ? (
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 px-3 py-1 bg-emerald-50 rounded-lg border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Bank details verified
                  </span>
                ) : !bankDocument || bankDocument.status === 'PENDING_UPLOAD' ? (
                  <span className="text-xs text-text-muted italic flex items-center gap-1.5 px-3 py-1">
                    <Clock className="w-3.5 h-3.5" />
                    Awaiting passbook upload
                  </span>
                ) : (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRejectBankClick}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />
                      Reject bank details
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleApproveBank}
                      disabled={bankReviewMutation.isPending}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Approve bank details
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Verification Progress Bar */}
          <div className="p-4 bg-purple-50/60 border border-purple-200/80 rounded-2xl">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-primary-dark flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Onboarding Verification Checklist
              </span>
              <span className="font-bold text-primary">
                {approvedCount} of {totalRequired} Items Approved
              </span>
            </div>
            <div className="w-full bg-purple-200/50 h-2 rounded-full overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-300"
                style={{ width: `${(approvedCount / totalRequired) * 100}%` }}
              />
            </div>
            {all6Approved && !isAlreadyActive && (
              <p className="text-[11px] text-emerald-700 font-semibold mt-2 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                All 6 KYC documents verified
                {isBankApproved ? ' and bank details approved' : ''}. Ready for account activation.
              </p>
            )}
          </div>

          {/* 6 Required Documents Checklist Cards */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Document Inspection Checklist (6 Items)
            </h3>

            {REQUIRED_6_DOCUMENTS.map((slot, index) => {
              const doc = getDocSlot(slot.type, slot.side)
              const status = doc?.status || 'MISSING'

              const statusBadgeStyles: Record<string, string> = {
                APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                PENDING_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
                REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
                PENDING_UPLOAD: 'bg-gray-100 text-gray-600 border-gray-200',
                MISSING: 'bg-gray-100 text-gray-500 border-gray-200',
              }

              return (
                <div
                  key={`${slot.type}-${slot.side}`}
                  className="p-4 rounded-xl border border-border bg-surface hover:border-gray-300 transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {index + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-text">{slot.label}</h4>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.2 rounded-full border ${
                              statusBadgeStyles[status] || statusBadgeStyles.MISSING
                            }`}
                          >
                            {status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted mt-0.5">{slot.description}</p>
                      </div>
                    </div>

                    {/* View Document Action */}
                    {doc?.viewUrl && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setViewingDoc(doc)
                            setIsDocModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark bg-purple-50 hover:bg-purple-100 px-2.5 py-1.5 rounded-lg border border-purple-200 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View File
                        </button>
                        <a
                          href={doc.viewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-text-muted hover:text-primary hover:bg-page rounded-lg transition-colors"
                          title="Open original file in new tab"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Metadata and Rejection Reason if any */}
                  {doc && doc.originalFileName && (
                    <div className="text-[11px] text-text-muted flex items-center gap-3 pt-1 border-t border-gray-100">
                      <span>File: <strong className="text-text font-mono">{doc.originalFileName}</strong></span>
                      {doc.sizeBytes && (
                        <span>Size: <strong className="text-text font-mono">{(doc.sizeBytes / 1024).toFixed(0)} KB</strong></span>
                      )}
                      {doc.submittedAt && (
                        <span>Uploaded: <strong className="text-text">{new Date(doc.submittedAt).toLocaleDateString('en-IN')}</strong></span>
                      )}
                    </div>
                  )}

                  {doc?.status === 'REJECTED' && doc.rejectionReason && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Rejection Reason: </span>
                        <span>{doc.rejectionReason}</span>
                      </div>
                    </div>
                  )}

                  {/* Document Action Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {status === 'APPROVED' ? (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 px-3 py-1 bg-emerald-50 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Verified by Operations
                      </span>
                    ) : status === 'MISSING' || status === 'PENDING_UPLOAD' ? (
                      <span className="text-xs text-text-muted italic flex items-center gap-1.5 px-3 py-1">
                        <Clock className="w-3.5 h-3.5" />
                        Awaiting upload from driver mobile app
                      </span>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRejectModalDoc(doc || null)}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          Reject with Reason
                        </Button>

                        <Button
                          size="sm"
                          onClick={() => handleApproveDoc(slot.type, slot.side)}
                          disabled={approveMutation.isPending}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Approve Document
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-border bg-surface shrink-0 flex flex-wrap items-center justify-between gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>

          {!isAlreadyActive ? (
            <div className="flex items-center gap-3">
              <Button
                onClick={handleActivateDriver}
                disabled={!all6Approved || activateMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
              >
                {activateMutation.isPending ? 'Activating Driver...' : 'Approve & Activate Driver'}
              </Button>
            </div>
          ) : (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Driver is Active in Fleet
            </span>
          )}
        </div>
      </aside>

      {/* Reject Document Modal */}
      <RejectDocumentModal
        driver={driver}
        documentItem={rejectModalDoc}
        isOpen={Boolean(rejectModalDoc)}
        onClose={() => setRejectModalDoc(null)}
        onSuccess={() => {
          setRejectModalDoc(null)
          onSuccess?.()
        }}
      />

      {/* Document Inspection & Preview Modal */}
      <DocumentViewerModal
        documentItem={viewingDoc}
        driverName={driver.fullName}
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false)
          setViewingDoc(null)
        }}
      />
    </>
  )
}
