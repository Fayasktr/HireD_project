import React, { useState } from 'react'
import {
  X,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  AlertTriangle,
  Eye,
  Building2,
  CreditCard,
  RotateCcw,
  Square,
  Clock,
  Calendar,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Alert } from '@/Components/Ui/Alert'
import { Drawer } from '@/Components/Ui/Drawer'
import { Modal } from '@/Components/Ui/Modal'
import { Select } from '@/Components/Ui/Select'
import { formatOnboardingDate, getOnboardingNextAction, REQUIRED_ONBOARDING_DOCUMENTS } from '@/Features/Drivers/Utils/OnboardingReview'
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
}

export const DriverOnboardingDrawer: React.FC<DriverOnboardingDrawerProps> = ({
  driver,
  isOpen,
  onClose,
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
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [docStatusFilter, setDocStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'MISSING'>('ALL')

  const batchReviewMutation = useSubmitBatchReview()

  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const availableRegions = regionsData?.items || []

  const { data: onboardingData, isError, isFetching, refetch } = useOnboardingDocuments(driver?.id || '', {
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
    setConfirmDiscard(false)
    setDraftRejectTarget(null)
    setIsDocModalOpen(false)
    setViewingDoc(null)
    setDocStatusFilter('ALL')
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
  const approvedKycCount = REQUIRED_ONBOARDING_DOCUMENTS.filter((slot) => {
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
  const progressPercent = TOTAL_DOCUMENTS_COUNT > 0
    ? Math.min(100, Math.round((approvedCount / TOTAL_DOCUMENTS_COUNT) * 100))
    : 0
  const canActivate = approvedKycCount === REQUIRED_ONBOARDING_DOCUMENTS.length &&
    (activeDriver.status === 'PENDING_ONBOARDING' || activeDriver.status === 'PENDING_REVIEW')
  const isAlreadyActive = activeDriver.status === 'ACTIVE'
  const draftCount = Object.keys(draftDecisions).length + Number(Boolean(draftBankDecision))
  const hasStagedDecisions = draftCount > 0
  const canSubmit = hasStagedDecisions || canActivate
  const nextAction = getOnboardingNextAction({ ...activeDriver, documents: activeDocuments })

  const matchesStatusFilter = (status: string) => {
    if (docStatusFilter === 'ALL') return true
    if (docStatusFilter === 'MISSING') {
      return status === 'PENDING_UPLOAD' || status === 'MISSING' || status === 'NOT_UPLOADED'
    }
    if (docStatusFilter === 'PENDING') {
      return (
        status === 'PENDING_REVIEW' ||
        status === 'UNDER_REVIEW' ||
        status === 'UPLOADED' ||
        status === 'RE_UPLOADED'
      )
    }
    return status === docStatusFilter
  }

  const filteredChecklistSlots = REQUIRED_ONBOARDING_DOCUMENTS.map((slot, index) => ({
    slot,
    itemNumber: index + 1,
  })).filter(({ slot }) => {
    const doc = getDocSlot(slot.type, slot.side)
    const effective = getEffectiveStatus(slot.type, slot.side, doc)
    return matchesStatusFilter(effective.status)
  })

  const bankEffectiveStatus = draftBankDecision?.status || bankDocument?.status || 'MISSING'
  const showBankSection = matchesStatusFilter(bankEffectiveStatus)

  const requestClose = () => {
    if (batchReviewMutation.isPending || isDocModalOpen || draftRejectTarget || showFirstWeekModal || confirmDiscard) return
    if (hasStagedDecisions) setConfirmDiscard(true)
    else onClose()
  }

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
  const handleSubmitBatchReview = async () => {
    if (!onboardingData || isError || isFetching || batchReviewMutation.isPending) return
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
        reviews = REQUIRED_ONBOARDING_DOCUMENTS.map((slot) => ({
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
        autoActivate: canActivate,
      })

      setDraftDecisions({})
      setDraftBankDecision(null)

      if (res.activated) {
        toast.success(res.message || `Driver ${activeDriver.fullName || activeDriver.driverCode} is now active.`)
        setShowFirstWeekModal(true)
      } else {
        toast.success(res.message || 'Review saved.')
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
      <Drawer isOpen onClose={requestClose} ariaLabel={`KYC review for ${activeDriver.fullName}`} widthClassName="w-full sm:w-[min(100%,660px)]">
        <header className="shrink-0 flex items-start justify-between gap-3 border-b border-border bg-gradient-to-br from-info-bg/90 via-surface to-surface p-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            {/* Driver Profile Photo Avatar */}
            <button
              type="button"
              disabled={!effectiveProfileImageUrl}
              aria-label="View profile photo"
              onClick={() => {
                if (!effectiveProfileImageUrl) return
                setViewingDoc({
                  id: 'profile-photo',
                  documentType: 'PASSBOOK',
                  side: 'SINGLE',
                  status: 'APPROVED',
                  originalFileName: `${activeDriver.fullName || 'driver'}-profile.jpg`,
                  contentType: 'image/jpeg',
                  viewUrl: effectiveProfileImageUrl,
                })
                setIsDocModalOpen(true)
              }}
              title={effectiveProfileImageUrl ? 'Click to inspect profile photo' : undefined}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-info-bg to-primary/15 border border-primary/20 flex items-center justify-center shrink-0 shadow-2xs ${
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
            </button>
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-xs font-semibold text-primary tracking-wide">{activeDriver.driverCode}</p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words text-lg font-bold text-text tracking-tight">{activeDriver.fullName}</h2>
                {nextAction.actor && (
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      nextAction.actor === 'Driver'
                        ? 'border-warning-border bg-warning-bg text-warning-text'
                        : 'border-info-border bg-info-bg text-info-text'
                    }`}
                  >
                    {nextAction.actor}
                  </span>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-xs text-text-muted">
                <Calendar className="size-3.5 text-primary/70 shrink-0" aria-hidden="true" />
                <span>Submitted on {formatOnboardingDate(driver.createdAt)}</span>
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-label="Close KYC review"
            onClick={requestClose}
            disabled={batchReviewMutation.isPending}
            className="h-8 w-8 p-0 rounded-xl shrink-0"
          >
            <X className="size-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-page/40 p-4 sm:px-6 sm:py-5">
          {/* 3-Card Contact & Zone Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
                <Phone className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-text-muted block">Phone</span>
                <p className="font-mono text-xs font-bold text-text tabular-nums truncate mt-0.5">
                  {activeDriver.phone || '—'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-text-muted block">Email</span>
                <p className="text-xs font-semibold text-text truncate mt-0.5" title={activeDriver.email || undefined}>
                  {activeDriver.email || '—'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-text-muted block">
                  {driverRegions.length > 1 ? 'Operating Regions' : 'Preferred Zone'}
                </span>
                {driverRegions.length > 1 ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {driverRegions.map((reg) => (
                      <span
                        key={reg}
                        className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-info-bg text-primary border border-info-border"
                      >
                        {reg}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-bold text-text truncate mt-0.5">
                    {driverRegions[0] || activeDriver.zone || activeDriver.preferredZone || activeDriver.district || '—'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {isError && (
            <Alert variant="error" title="Couldn’t load verification documents">
              <p>Retry to refresh the documents before saving a review.</p>
              <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()} className="mt-2">Retry</Button>
            </Alert>
          )}
          {!onboardingData && !isError && (
            <p role="status" className="text-sm text-text-muted">Loading verification documents…</p>
          )}
          {onboardingData && !isError && (
          <fieldset disabled={batchReviewMutation.isPending} className="min-w-0 space-y-4">
          <section aria-label="Verification progress" className="rounded-2xl border border-info-border/80 bg-info-bg/35 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface border border-info-border text-primary shadow-2xs">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-text-muted block">Onboarding Progress</span>
                  <span className="text-xs sm:text-sm font-bold tabular-nums text-text block truncate">
                    {approvedCount} of {TOTAL_DOCUMENTS_COUNT} Documents Approved
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold tabular-nums text-primary shrink-0">
                {progressPercent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Documents approved including passbook"
              aria-valuemin={0}
              aria-valuemax={TOTAL_DOCUMENTS_COUNT}
              aria-valuenow={Math.min(approvedCount, TOTAL_DOCUMENTS_COUNT)}
              className="h-1.5 overflow-hidden rounded-full bg-primary/10"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  approvedCount >= TOTAL_DOCUMENTS_COUNT
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-primary to-accent'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </section>

          {/* 7 Documents Checklist */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Document Inspection Checklist ({TOTAL_DOCUMENTS_COUNT} Items)
              </h3>
              <div className="flex items-center gap-2">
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
                <div className="w-36">
                  <Select
                    size="sm"
                    value={docStatusFilter}
                    onChange={(val) =>
                      setDocStatusFilter(val as 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'MISSING')
                    }
                    options={[
                      { value: 'ALL', label: 'All Status' },
                      { value: 'PENDING', label: 'Pending' },
                      { value: 'APPROVED', label: 'Verified' },
                      { value: 'REJECTED', label: 'Rejected' },
                      { value: 'MISSING', label: 'Not Uploaded' },
                    ]}
                  />
                </div>
              </div>
            </div>

            {filteredChecklistSlots.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs">
            {filteredChecklistSlots.map(({ slot, itemNumber }) => {
              const doc = getDocSlot(slot.type, slot.side)
              const isDocUploaded = isDocumentUploaded(doc)
              const effective = getEffectiveStatus(slot.type, slot.side, doc)
              const status = effective.status
              const isDraft = effective.isDraft
              const isApproved = status === 'APPROVED'

              if (isApproved && !isDraft) {
                return (
                  <div
                    key={`${slot.type}-${slot.side}`}
                    className="border-b border-border last:border-b-0 px-3.5 py-2.5 sm:px-4 bg-emerald-50/15 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold text-[11px] shrink-0 tabular-nums">
                        {itemNumber}
                      </span>
                      <h4 className="text-xs sm:text-sm font-medium text-text truncate">{slot.label}</h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderDocumentBadge(status, false)}
                      {isDocUploaded && doc?.viewUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewingDoc(doc)
                            setIsDocModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark bg-info-bg hover:bg-primary/15 px-2.5 py-1 rounded-lg border border-info-border transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View File
                        </button>
                      )}
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={`${slot.type}-${slot.side}`}
                  className={`border-b border-border last:border-b-0 p-3.5 sm:p-4 transition-colors space-y-2.5 ${
                    isDraft && isApproved
                      ? 'bg-emerald-50/25'
                      : 'hover:bg-page/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-page border border-border text-text-muted flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 tabular-nums">
                        {itemNumber}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-text">{slot.label}</h4>
                        {isDocUploaded && doc?.submittedAt && (
                          <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-0.5">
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

                    {/* Status + View Document Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDocUploaded && renderDocumentBadge(status, isDraft)}
                      {isDocUploaded && doc?.viewUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewingDoc(doc)
                            setIsDocModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark bg-info-bg hover:bg-primary/15 px-2.5 py-1.5 rounded-lg border border-info-border transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View File
                        </button>
                      )}
                    </div>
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
                      <div className="p-2.5 bg-danger-bg border border-danger-border rounded-lg text-xs text-danger-text flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">
                            {isDraft ? 'Draft Rejection Reason: ' : 'Rejection Reason: '}
                          </span>
                          <span>{effective.rejectionReason}</span>
                        </div>
                      </div>
                    )
                  )}

                  {/* Document Decision Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 flex-wrap">
                    {!isDocUploaded ? (
                      <span className="text-xs text-text-muted italic">Document not uploaded yet</span>
                    ) : isDraft && isApproved ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleStageReset(slot.type, slot.side)}
                        className="text-text-muted hover:text-text text-xs cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        Reset
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5 flex-wrap">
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
                              ? 'bg-danger-bg text-danger-text border border-danger-border'
                              : 'text-danger-hover hover:bg-danger-bg hover:text-danger-text'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          {status === 'REJECTED' ? 'Edit Rejection' : 'Reject with Reason'}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
            </div>
            )}

            {filteredChecklistSlots.length === 0 && !showBankSection && (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-xs text-text-muted">
                No documents match the selected status.
              </div>
            )}
          </div>

          {/* Payout Bank Details Section (Item 7) */}
          {showBankSection && (
          <div className="p-4 rounded-2xl border border-border bg-surface space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-page border border-border text-text-muted flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                  7
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text">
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

                    {isBankDocUploaded && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {renderDocumentBadge(bankEffectiveStatus, Boolean(draftBankDecision))}
                        {bankDocument?.viewUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setViewingDoc(bankDocument as unknown as DriverDocumentItem)
                              setIsDocModalOpen(true)
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark bg-info-bg hover:bg-primary/15 px-2.5 py-1.5 rounded-lg border border-info-border transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View File
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {!isBankDocUploaded ? (
                    <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 flex-wrap">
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
                          <div className="p-2.5 bg-danger-bg border border-danger-border rounded-lg text-xs text-danger-text flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold">
                                {draftBankDecision ? 'Draft Rejection Reason: ' : 'Rejection Reason: '}
                              </span>
                              <span>{draftBankDecision?.rejectionReason || bankDocument?.rejectionReason}</span>
                            </div>
                          </div>
                        )
                      )}

                      {/* Bottom Actions */}
                      {(!draftBankDecision && bankDocument?.status === 'APPROVED') ? null : (
                        <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 flex-wrap">
                          {draftBankDecision?.status === 'APPROVED' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDraftBankDecision(null)}
                              className="text-text-muted hover:text-text text-xs cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" />
                              Reset
                            </Button>
                          ) : (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <label
                                className="inline-flex items-center gap-2 text-xs font-semibold select-none cursor-pointer px-2.5 py-1.5 rounded-lg transition-colors text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <input
                                  type="checkbox"
                                  checked={false}
                                  onChange={() => {
                                    setDraftBankDecision({ status: 'APPROVED' })
                                  }}
                                  className="sr-only"
                                />
                                <Square className="w-4 h-4 text-slate-400 shrink-0" />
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
                                    ? 'bg-danger-bg text-danger-text border border-danger-border'
                                    : 'text-danger-hover hover:bg-danger-bg hover:text-danger-text'
                                }`}
                              >
                                <XCircle className="w-3.5 h-3.5 mr-1" />
                                {(draftBankDecision?.status || bankDocument?.status) === 'REJECTED'
                                  ? 'Edit Rejection'
                                  : 'Reject with Reason'}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })()}
          </div>
          )}
          </fieldset>
          )}
        </div>

        <footer className="shrink-0 space-y-2 border-t border-border bg-surface p-4 sm:px-6">
          {actionError && <Alert variant="error">{actionError}</Alert>}
          {onboardingData && !isError && (
            <p role="status" className="text-xs text-text-muted">
              {canActivate
                ? 'All required identity documents are approved. Activation gives this driver access to fleet work.'
                : hasStagedDecisions
                  ? `${draftCount} unsaved ${draftCount === 1 ? 'decision' : 'decisions'}`
                  : isAlreadyActive
                    ? 'Driver is active.'
                    : 'Review uploaded documents to add decisions.'}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" onClick={requestClose} disabled={batchReviewMutation.isPending}>Close</Button>
            {isAlreadyActive && !hasStagedDecisions ? (
              <Button variant="secondary" onClick={() => setShowFirstWeekModal(true)}>
                <Calendar className="size-4" /> Set First-Week Schedule
              </Button>
            ) : (
              <Button
                onClick={() => void handleSubmitBatchReview()}
                disabled={!onboardingData || isError || isFetching || !canSubmit || batchReviewMutation.isPending}
              >
                {batchReviewMutation.isPending
                  ? canActivate ? 'Activating…' : 'Saving review…'
                  : canActivate
                    ? hasStagedDecisions ? 'Save review and activate driver' : 'Activate driver'
                    : 'Save review'}
              </Button>
            )}
          </div>
        </footer>
      </Drawer>

      <Modal isOpen={confirmDiscard} onClose={() => setConfirmDiscard(false)} title="Discard unsaved decisions?">
        <p className="text-sm text-text-muted">Closing this review will discard the decisions you’ve staged.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button
            variant="danger"
            className="!bg-danger-hover hover:!bg-danger-text"
            onClick={onClose}
          >
            Discard decisions
          </Button>
          <Button
            className="!bg-primary-hover hover:!bg-primary-dark"
            onClick={() => setConfirmDiscard(false)}
          >
            Keep reviewing
          </Button>
        </div>
      </Modal>

      {/* Reject Document Draft Modal */}
      <RejectDocumentDraftModal
        driver={driver}
        slot={draftRejectTarget?.slot || null}
        documentItem={draftRejectTarget?.documentItem}
        isOpen={Boolean(draftRejectTarget)}
        initialReason={
          draftRejectTarget
            ? draftRejectTarget.isBank
              ? draftBankDecision?.rejectionReason || ''
              : draftDecisions[`${draftRejectTarget.slot.type}:${draftRejectTarget.slot.side}`]?.rejectionReason ||
                draftRejectTarget.documentItem?.rejectionReason ||
                ''
            : ''
        }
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
