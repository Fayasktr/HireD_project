import React, { useState } from 'react'
import {
  X,
  MapPin,
  Car,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Eye,
  Building2,
  CreditCard,
  Send,
  RotateCcw,
  Square,
  Clock,
  Calendar,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import {
  useOnboardingDocuments,
  useSubmitBatchReview,
} from '../Hooks/UseDriverQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import { RejectDocumentDraftModal } from './RejectDocumentDraftModal'
import { DocumentViewerModal } from './DocumentViewerModal'
import { FirstWeekAvailabilityModal } from './FirstWeekAvailabilityModal'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type {
  Driver,
  DriverDocumentItem,
  DriverDocumentType,
  DriverDocumentSide,
  BatchReviewSlot,
  BankDocumentReviewSlot,
  DriverOnboardingBankDocument,
} from '../Types'

const isDocumentUploaded = (
  doc?: DriverDocumentItem | DriverOnboardingBankDocument | null
): boolean => {
  if (!doc) return false
  if (
    doc.status === 'PENDING_UPLOAD' ||
    doc.status === 'MISSING' ||
    doc.status === 'NOT_UPLOADED'
  ) {
    return false
  }
  if (Boolean(doc.viewUrl) || Boolean((doc as DriverDocumentItem).objectKey) || Boolean(doc.submittedAt)) {
    return true
  }
  return (
    doc.status === 'UPLOADED' ||
    doc.status === 'RE_UPLOADED' ||
    doc.status === 'PENDING_REVIEW' ||
    doc.status === 'UNDER_REVIEW' ||
    doc.status === 'APPROVED' ||
    doc.status === 'REJECTED'
  )
}

interface DriverOnboardingDrawerProps {
  driver: Driver | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const REQUIRED_6_DOCUMENTS: Array<{
  type: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE'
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
  const [actionError, setActionError] = useState<string | null>(null)
  const [viewingDoc, setViewingDoc] = useState<DriverDocumentItem | null>(null)
  const [isDocModalOpen, setIsDocModalOpen] = useState(false)

  // Local draft decision map for batch review: key is `${type}:${side}`
  const [draftDecisions, setDraftDecisions] = useState<
    Record<string, { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string | null }>
  >({})
  const [draftBankDecision, setDraftBankDecision] = useState<BankDocumentReviewSlot | null>(null)

  // Target slot for entering rejection feedback
  const [draftRejectTarget, setDraftRejectTarget] = useState<{
    slot: { type: DriverDocumentType; side: DriverDocumentSide; label: string }
    documentItem?: DriverDocumentItem | null
    isBank?: boolean
  } | null>(null)
  const [showFirstWeekModal, setShowFirstWeekModal] = useState(false)

  const batchReviewMutation = useSubmitBatchReview()

  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

  const { data: onboardingData, refetch } = useOnboardingDocuments(driver?.id || '', {
    enabled: isOpen && Boolean(driver?.id),
  })

  // Reset local draft state when switching drivers or opening drawer (adjusting state during render)
  const [prevDrawerKey, setPrevDrawerKey] = useState(() => `${driver?.id || ''}:${isOpen}`)
  const currentDrawerKey = `${driver?.id || ''}:${isOpen}`
  if (prevDrawerKey !== currentDrawerKey) {
    setPrevDrawerKey(currentDrawerKey)
    setDraftDecisions({})
    setDraftBankDecision(null)
    setActionError(null)
    setShowFirstWeekModal(false)
  }

  if (!isOpen || !driver) return null

  const effectiveProfileImageUrl =
    onboardingData?.profileImageUrl ||
    onboardingData?.driver?.profileImageUrl ||
    driver?.profileImageUrl ||
    null

  const activeDriver = {
    ...driver,
    ...(onboardingData?.driver || {}),
    profileImageUrl: effectiveProfileImageUrl,
  } as Driver
  const driverRegions = getDriverRegionNames(activeDriver, availableRegions)
  const activeDocuments = onboardingData?.documents ?? activeDriver.documents ?? []
  const bankAccount = onboardingData?.bankAccount
  const bankDocument = onboardingData?.bankDocument

  // Find document item matching required slot
  const getDocSlot = (type: DriverDocumentType, side: DriverDocumentSide): DriverDocumentItem | undefined => {
    return activeDocuments.find((d) => d.documentType === type && d.side === side)
  }

  // Helper to determine effective status of a slot (draft decision overrides server status)
  const getEffectiveStatus = (
    type: DriverDocumentType,
    side: DriverDocumentSide,
    serverDoc?: DriverDocumentItem
  ): { status: string; isDraft: boolean; rejectionReason?: string | null } => {
    const key = `${type}:${side}`
    if (draftDecisions[key]) {
      return {
        status: draftDecisions[key].status,
        isDraft: true,
        rejectionReason: draftDecisions[key].rejectionReason,
      }
    }
    return {
      status: serverDoc?.status || 'MISSING',
      isDraft: false,
      rejectionReason: serverDoc?.rejectionReason,
    }
  }

  // 6 KYC Document Slots
  const approvedKycCount = REQUIRED_6_DOCUMENTS.filter((slot) => {
    const doc = getDocSlot(slot.type, slot.side)
    const effective = getEffectiveStatus(slot.type, slot.side, doc)
    return effective.status === 'APPROVED'
  }).length

  // 1 Bank Document Slot (Passbook)
  const isBankApproved =
    draftBankDecision?.status === 'APPROVED' ||
    (!draftBankDecision &&
      bankDocument?.status === 'APPROVED' &&
      bankAccount?.verificationStatus === 'APPROVED')

  const TOTAL_DOCUMENTS_COUNT = onboardingData?.compliance?.totalRequired ?? 7
  const approvedCount = approvedKycCount + (isBankApproved ? 1 : 0)
  const allApproved = approvedCount === TOTAL_DOCUMENTS_COUNT
  const canActivate = allApproved || approvedKycCount === 6
  const isAlreadyActive = activeDriver.status === 'ACTIVE'
  const hasStagedDecisions =
    Object.keys(draftDecisions).length > 0 || draftBankDecision !== null
  const canSubmit = hasStagedDecisions || (canActivate && !isAlreadyActive)

  // Draft checkbox toggle for approval: Mark as Verified
  const handleToggleApproveDraft = (
    type: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE',
    side: DriverDocumentSide,
    serverDoc?: DriverDocumentItem
  ) => {
    if (!isDocumentUploaded(serverDoc)) return
    const key = `${type}:${side}`
    const effective = getEffectiveStatus(type, side, serverDoc)

    if (effective.status === 'APPROVED') {
      // Toggle off / reset
      setDraftDecisions((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    } else {
      // Mark as Verified in local draft
      setDraftDecisions((prev) => ({
        ...prev,
        [key]: { status: 'APPROVED', rejectionReason: null },
      }))
    }
  }

  const handleStageRejectConfirm = (reason: string) => {
    if (!draftRejectTarget) return
    if (draftRejectTarget.isBank) {
      setDraftBankDecision({ status: 'REJECTED', rejectionReason: reason })
    } else {
      const key = `${draftRejectTarget.slot.type}:${draftRejectTarget.slot.side}`
      setDraftDecisions((prev) => ({
        ...prev,
        [key]: { status: 'REJECTED', rejectionReason: reason },
      }))
    }
    setDraftRejectTarget(null)
  }

  const handleStageReset = (type: DriverDocumentType, side: DriverDocumentSide) => {
    const key = `${type}:${side}`
    setDraftDecisions((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleResetAllDrafts = () => {
    setDraftDecisions({})
    setDraftBankDecision(null)
  }

  // Submit batch review to POST /api/v1/admin/driver-onboarding/:id/submit
  const handleSubmitBatchReview = async (autoActivate = true) => {
    setActionError(null)

    // Build reviews array
    let reviews: BatchReviewSlot[] = Object.entries(draftDecisions).map(([key, val]) => {
      const [type, side] = key.split(':')
      return {
        documentType: type as 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE',
        side: side as DriverDocumentSide,
        status: val.status,
        rejectionReason: val.rejectionReason || null,
      }
    })

    // If clicking "Approve & Activate Driver" when all are already approved on server
    if (reviews.length === 0 && !draftBankDecision) {
      if (canActivate) {
        // Submit all 6 as approved to ensure activation
        reviews = REQUIRED_6_DOCUMENTS.map((slot) => ({
          documentType: slot.type,
          side: slot.side,
          status: 'APPROVED',
          rejectionReason: null,
        }))
      } else {
        toast.warning('No decisions selected. Please mark at least one document as verified or rejected.')
        return
      }
    }

    try {
      const res = await batchReviewMutation.mutateAsync({
        driverId: driver.id,
        reviews,
        bankDocument: draftBankDecision
          ? {
              status: draftBankDecision.status,
              ...(draftBankDecision.rejectionReason ? { rejectionReason: draftBankDecision.rejectionReason } : {}),
            }
          : undefined,
        autoActivate,
      })

      toast.success(res.message || 'Batch review submitted successfully.')
      setDraftDecisions({})
      setDraftBankDecision(null)
      refetch()
      onSuccess?.()

      if (res.activated) {
        toast.success(`Driver ${activeDriver.fullName || activeDriver.driverCode} is now active in fleet.`)
        setShowFirstWeekModal(true)
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to submit batch review.')
      setActionError(msg)
      toast.error(msg)
    }
  }

  const renderDocumentBadge = (status: string, isDraft: boolean) => {
    if (status === 'APPROVED') {
      return (
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 inline-flex items-center gap-1 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Verified{isDraft ? ' (Draft)' : ''}
        </span>
      )
    }
    if (status === 'REJECTED') {
      // Rejection status already shown via the rejection reason banner and edit button
      return null
    }
    if (status === 'RE_UPLOADED') {
      return (
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200 inline-flex items-center gap-1 shrink-0">
          <RotateCcw className="w-3.5 h-3.5 text-indigo-600" />
          Re-uploaded{isDraft ? ' (Draft)' : ''}
        </span>
      )
    }
    if (status === 'PENDING_UPLOAD' || status === 'MISSING' || status === 'NOT_UPLOADED') {
      return (
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-slate-100 text-slate-500 border-slate-200 inline-flex items-center gap-1 shrink-0">
          Not Uploaded
        </span>
      )
    }
    return (
      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border bg-amber-50 text-amber-700 border-amber-200 inline-flex items-center gap-1 shrink-0">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        Pending{isDraft ? ' (Draft)' : ''}
      </span>
    )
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
        className="fixed top-0 right-0 bottom-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] bg-surface border-l border-border z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
        aria-modal="true"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border flex items-start justify-between bg-surface shrink-0 gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            {/* Driver Profile Photo Avatar */}
            <div
              onClick={() => {
                if (!effectiveProfileImageUrl) return
                setViewingDoc({
                  id: 'profile-photo',
                  documentType: 'PASSBOOK' as unknown as DriverDocumentType,
                  side: 'SINGLE',
                  status: 'APPROVED',
                  originalFileName: `${activeDriver.fullName || 'driver'}-profile.jpg`,
                  contentType: 'image/jpeg',
                  viewUrl: effectiveProfileImageUrl,
                })
                setIsDocModalOpen(true)
              }}
              title={effectiveProfileImageUrl ? 'Click to inspect profile photo' : undefined}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-purple-50 border border-purple-200/80 flex items-center justify-center shrink-0 shadow-xs ${
                effectiveProfileImageUrl ? 'cursor-pointer hover:ring-2 hover:ring-primary/40 transition-all' : ''
              }`}
            >
              {effectiveProfileImageUrl ? (
                <img
                  src={effectiveProfileImageUrl}
                  alt={activeDriver.fullName || 'Driver'}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                    const fallback = e.currentTarget.parentElement?.querySelector('.drawer-avatar-fallback') as HTMLElement | null
                    if (fallback) fallback.classList.remove('hidden')
                  }}
                />
              ) : null}
              <span
                className={`drawer-avatar-fallback text-base sm:text-lg font-bold text-primary ${
                  effectiveProfileImageUrl ? 'hidden' : 'flex'
                }`}
              >
                {(activeDriver.fullName?.trim() || 'DR').slice(0, 2).toUpperCase()}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200">
                  {activeDriver.driverCode}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                    activeDriver.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : activeDriver.status === 'PENDING_REVIEW'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-gray-100 text-gray-700 border border-gray-200'
                  }`}
                >
                  {(activeDriver.status || 'UNKNOWN').replace(/_/g, ' ')}
                </span>
                {hasStagedDecisions && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-[#6F2794] border border-purple-200 animate-pulse">
                    Draft Decisions Active ({Object.keys(draftDecisions).length + (draftBankDecision ? 1 : 0)})
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-text mt-1.5 truncate">
                {activeDriver.fullName || 'Applicant Driver'}
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                KYC Document Verification Desk • Submitted on{' '}
                {new Date(activeDriver.createdAt).toLocaleDateString('en-IN')}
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

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          {/* Quick Summary Strip: Contact & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-gray-50/80 rounded-2xl border border-border text-xs">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-primary flex items-center justify-center shrink-0">
                <Car className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">
                  Contact Information
                </span>
                <p className="font-mono text-xs text-text font-bold mt-0.5">{activeDriver.phone}</p>
                <p className="text-xs text-text-muted truncate">{activeDriver.email || '—'}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">
                  {driverRegions.length > 1 ? 'Operating Regions' : 'Preferred Zone'}
                </span>
                {driverRegions.length > 1 ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {driverRegions.map((reg) => (
                      <span
                        key={reg}
                        className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-primary border border-purple-200"
                      >
                        {reg}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm font-bold text-text">
                    {driverRegions[0] || activeDriver.zone || activeDriver.preferredZone || activeDriver.district || '—'}
                  </p>
                )}
                {activeDriver.locality && (
                  <p className="text-xs text-text-muted truncate">
                    {activeDriver.locality}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Verification Progress Bar */}
          <div className="p-4 bg-purple-50/60 border border-purple-200/80 rounded-2xl">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-primary-dark flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Onboarding Verification Checklist
              </span>
              <span className="font-bold text-primary">
                {approvedCount} of {TOTAL_DOCUMENTS_COUNT} Documents Approved
              </span>
            </div>
            <div className="w-full bg-purple-200/50 h-2 rounded-full overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-300"
                style={{ width: `${(approvedCount / TOTAL_DOCUMENTS_COUNT) * 100}%` }}
              />
            </div>
            {allApproved && !isAlreadyActive && (
              <p className="text-[11px] text-emerald-700 font-semibold mt-2 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                All 7 document items verified. Ready to submit and activate into fleet.
              </p>
            )}
          </div>

          {/* 7 Documents Checklist Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Document Inspection Checklist (7 Items)
              </h3>
              {hasStagedDecisions && (
                <button
                  type="button"
                  onClick={handleResetAllDrafts}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Decisions
                </button>
              )}
            </div>

            {REQUIRED_6_DOCUMENTS.map((slot, index) => {
              const doc = getDocSlot(slot.type, slot.side)
              const isDocUploaded = isDocumentUploaded(doc)
              const effective = getEffectiveStatus(slot.type, slot.side, doc)
              const status = effective.status
              const isDraft = effective.isDraft
              const isApproved = status === 'APPROVED'

              return (
                <div
                  key={`${slot.type}-${slot.side}`}
                  className={`p-4 rounded-xl border transition-all space-y-3 ${
                    isDraft
                      ? isApproved
                        ? 'border-emerald-300 bg-emerald-50/20 shadow-2xs'
                        : 'border-rose-300 bg-rose-50/20 shadow-2xs'
                      : isApproved
                      ? 'border-emerald-200/80 bg-emerald-50/10'
                      : 'border-border bg-surface hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-text">{slot.label}</h4>
                        {isDocUploaded && doc?.submittedAt && (
                          <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-1">
                            <span>
                              Uploaded:{' '}
                              <strong className="text-text font-medium">
                                {new Date(doc.submittedAt).toLocaleDateString('en-IN')}
                              </strong>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* View Document Action */}
                    {isDocUploaded && doc?.viewUrl && (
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

                  {/* Rejection Reason if any */}
                  {effective.rejectionReason && (
                    status === 'RE_UPLOADED' && !isDraft ? (
                      <div className="p-2.5 bg-indigo-50/80 border border-indigo-200 rounded-lg text-xs text-indigo-950 flex items-start gap-2">
                        <RotateCcw className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-indigo-900">
                            Previous Rejection Reason:{' '}
                          </span>
                          <span className="text-indigo-800">{effective.rejectionReason}</span>
                          <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
                            Driver submitted a new replacement document. Please inspect and verify.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">
                            {isDraft ? 'Draft Rejection Reason: ' : 'Rejection Reason: '}
                          </span>
                          <span>{effective.rejectionReason}</span>
                          <p className="text-[11px] text-rose-600 font-medium mt-0.5">Driver must re-upload a valid document.</p>
                        </div>
                      </div>
                    )
                  )}

                  {/* Document Decision Actions & Status in Bottom Right */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                    {!isDocUploaded ? (
                      <span className="text-xs text-text-muted italic">Document not uploaded yet</span>
                    ) : isApproved && !isDraft ? (
                      <>
                        <div />
                        <div className="ml-auto">
                          {renderDocumentBadge(status, false)}
                        </div>
                      </>
                    ) : isDraft && isApproved ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStageReset(slot.type, slot.side)}
                          className="text-text-muted hover:text-text text-xs cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" />
                          Reset
                        </Button>
                        <div className="ml-auto">
                          {renderDocumentBadge(status, true)}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Left: Mark as Verified Checkbox */}
                          <label
                            className="inline-flex items-center gap-2 text-xs font-semibold select-none cursor-pointer px-2.5 py-1.5 rounded-lg transition-colors text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={false}
                              onChange={() => handleToggleApproveDraft(slot.type, slot.side, doc)}
                              className="sr-only"
                            />
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>Mark as Verified</span>
                          </label>

                          {/* Right: Actions */}
                          {isDraft && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleStageReset(slot.type, slot.side)}
                              className="text-text-muted hover:text-text text-xs cursor-pointer"
                            >
                              Reset
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setDraftRejectTarget({
                                slot: { type: slot.type, side: slot.side, label: slot.label },
                                documentItem: doc,
                              })
                            }
                            className={`text-xs font-semibold cursor-pointer ${
                              status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            {status === 'REJECTED' ? 'Edit Rejection' : 'Reject with Reason'}
                          </Button>
                        </div>

                        {/* Status badge in Bottom Right (only when not rejected) */}
                        {status !== 'REJECTED' && (
                          <div className="ml-auto">
                            {renderDocumentBadge(status, isDraft)}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Payout Bank Details Section (Item 7) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center font-bold text-xs shrink-0">
                  7
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Payout Bank Account & Passbook
                  </h3>
                </div>
              </div>
            </div>

            {bankAccount ? (
              <div className="space-y-2 text-xs divide-y divide-slate-100">
                <div className="flex justify-between pt-1">
                  <span className="text-text-muted">Account Holder:</span>
                  <span className="font-semibold text-text">{bankAccount.accountHolderName || '—'}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-text-muted">Account Number:</span>
                  <span className="font-mono font-bold text-text">{bankAccount.accountNumber || '—'}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-text-muted">IFSC Code:</span>
                  <span className="font-mono font-bold text-primary">{bankAccount.ifscCode || '—'}</span>
                </div>
                {bankAccount.bankName && (
                  <div className="flex justify-between pt-2">
                    <span className="text-text-muted">Bank Name:</span>
                    <span className="font-medium text-text">{bankAccount.bankName}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-dashed border-slate-200 text-xs text-text-muted text-center italic">
                No bank account details registered yet.
              </div>
            )}

            {/* Passbook Document Inspection */}
            {(() => {
              const isBankDocUploaded = isDocumentUploaded(bankDocument)
              return (
                <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <Building2 className="w-4 h-4 text-text-muted shrink-0" />
                      <span className="font-medium text-text truncate">
                        Passbook
                      </span>
                    </div>

                    {isBankDocUploaded && bankDocument?.viewUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setViewingDoc(bankDocument as unknown as DriverDocumentItem)
                          setIsDocModalOpen(true)
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark bg-purple-50 px-2.5 py-1.5 rounded-lg border border-purple-200 transition-colors cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View File
                      </button>
                    )}
                  </div>

                  {!isBankDocUploaded ? (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs text-text-muted italic">Document not uploaded yet</span>
                    </div>
                  ) : (
                    <>
                      {/* Rejection reason banner for passbook if any */}
                      {(draftBankDecision?.rejectionReason || bankDocument?.rejectionReason) && (
                        (draftBankDecision?.status || bankDocument?.status) === 'RE_UPLOADED' && !draftBankDecision ? (
                          <div className="p-2.5 bg-indigo-50/80 border border-indigo-200 rounded-lg text-xs text-indigo-950 flex items-start gap-2">
                            <RotateCcw className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold text-indigo-900">
                                Previous Rejection Reason:{' '}
                              </span>
                              <span className="text-indigo-800">{bankDocument?.rejectionReason}</span>
                              <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
                                Driver submitted a new replacement passbook. Please inspect and verify.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold">
                                {draftBankDecision ? 'Draft Rejection Reason: ' : 'Rejection Reason: '}
                              </span>
                              <span>{draftBankDecision?.rejectionReason || bankDocument?.rejectionReason}</span>
                              <p className="text-[11px] text-rose-600 font-medium mt-0.5">Driver must re-upload a valid document.</p>
                            </div>
                          </div>
                        )
                      )}

                      {/* Bottom Actions & Status in Bottom Right */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        {!draftBankDecision && bankDocument?.status === 'APPROVED' ? (
                          <>
                            <div />
                            <div className="ml-auto">
                              {renderDocumentBadge('APPROVED', false)}
                            </div>
                          </>
                        ) : draftBankDecision?.status === 'APPROVED' ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDraftBankDecision(null)}
                              className="text-text-muted hover:text-text text-xs cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" />
                              Reset
                            </Button>
                            <div className="ml-auto">
                              {renderDocumentBadge('APPROVED', true)}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <label
                                className="inline-flex items-center gap-1.5 text-xs font-semibold select-none cursor-pointer px-2 py-1 rounded-md transition-colors text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <input
                                  type="checkbox"
                                  checked={false}
                                  onChange={() => {
                                    setDraftBankDecision({ status: 'APPROVED' })
                                  }}
                                  className="sr-only"
                                />
                                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>Mark as Verified</span>
                              </label>

                              {draftBankDecision && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDraftBankDecision(null)}
                                  className="text-text-muted hover:text-text text-xs cursor-pointer"
                                >
                                  Reset
                                </Button>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setDraftRejectTarget({
                                    slot: { type: 'PASSBOOK' as DriverDocumentType, side: 'SINGLE', label: 'Passbook' },
                                    documentItem: bankDocument as unknown as DriverDocumentItem,
                                    isBank: true,
                                  })
                                }
                                className={`text-xs font-semibold cursor-pointer ${
                                  (draftBankDecision?.status || bankDocument?.status) === 'REJECTED'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                                }`}
                              >
                                <XCircle className="w-3.5 h-3.5 mr-1" />
                                {(draftBankDecision?.status || bankDocument?.status) === 'REJECTED'
                                  ? 'Edit Rejection'
                                  : 'Reject with Reason'}
                              </Button>
                            </div>

                            {/* Status badge in Bottom Right (only when not rejected) */}
                            {(draftBankDecision?.status || bankDocument?.status) !== 'REJECTED' && (
                              <div className="ml-auto">
                                {renderDocumentBadge(
                                  draftBankDecision?.status || bankDocument?.status || 'MISSING',
                                  Boolean(draftBankDecision)
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            })()}
          </div>
        </div>

        {/* Footer Actions - Single Horizontal Line */}
        <div className="p-4 sm:p-5 border-t border-border bg-surface shrink-0 flex items-center justify-between gap-3">
          <Button variant="secondary" onClick={onClose} className="rounded-xl text-xs font-semibold">
            Close
          </Button>

          <div className="flex items-center gap-2">
            {isAlreadyActive && !hasStagedDecisions && (
              <>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Driver Active
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowFirstWeekModal(true)}
                  className="rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Set First-Week Schedule
                </Button>
              </>
            )}

            <Button
              onClick={() => handleSubmitBatchReview(true)}
              disabled={!canSubmit || batchReviewMutation.isPending}
              className="bg-[#6F2794] hover:bg-[#5B1F7A] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer shadow-xs transition-all flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {batchReviewMutation.isPending
                ? 'Updating Status...'
                : 'Update Verification Status'}
            </Button>
          </div>
        </div>
      </aside>

      {/* Reject Document Draft Modal */}
      <RejectDocumentDraftModal
        driver={driver}
        slot={draftRejectTarget?.slot || null}
        documentItem={draftRejectTarget?.documentItem}
        isOpen={Boolean(draftRejectTarget)}
        onClose={() => setDraftRejectTarget(null)}
        onConfirm={handleStageRejectConfirm}
      />

      {/* Document Inspection & Preview Modal */}
      <DocumentViewerModal
        documentItem={viewingDoc}
        driverName={driver.fullName}
        bankDetails={onboardingData?.bankAccount || null}
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false)
          setViewingDoc(null)
        }}
      />

      {/* First-Week Schedule Modal (FR-401) */}
      <FirstWeekAvailabilityModal
        isOpen={showFirstWeekModal}
        driverId={driver.id}
        driverName={activeDriver.fullName || activeDriver.driverCode}
        onClose={() => {
          setShowFirstWeekModal(false)
          onClose()
        }}
      />
    </>
  )
}
