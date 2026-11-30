import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useCreateApprovalMutation } from '@/Features/Approvals/Hooks/UseApprovalsQueries'
import React, { useState } from 'react'
import {
  CreditCard,
  ShieldCheck,
  Calendar,
  Clock,
  XCircle,
  AlertTriangle,
  Eye,
  FileText,
  Briefcase,
  MapPin,
  RotateCcw,
} from 'lucide-react'
import { Alert, Button, Spinner } from '@/Components/Ui'
import { SuspendDriverModal } from './SuspendDriverModal'
import { ReactivateDriverModal } from './ReactivateDriverModal'
import { DocumentViewerModal } from './DocumentViewerModal'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import {
  useDriverBankDetails,
  useReviewDriverBank,
  useOnboardingDocuments,
  useDriverAvailability,
  useApproveDocument,
  useRejectDocument,
  useUpdateDriverProfile,
} from '../Hooks/UseDriverQueries'
import { getDriverRegionNames } from '../Utils/DriverRegionUtils'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import type { Driver, DriverDocumentItem, DriverDocumentStatus } from '../Types'

interface DriverProfileProps {
  driver: Driver
  children?: React.ReactNode
}

export function DriverProfile({ driver, children }: DriverProfileProps) {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'KYC' | 'CALENDAR'>('OVERVIEW')
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false)
  const [isReactivateModalOpen, setIsReactivateModalOpen] = useState(false)
  const [viewingDoc, setViewingDoc] = useState<DriverDocumentItem | null>(null)
  const [isDocModalOpen, setIsDocModalOpen] = useState(false)

  // Driver Type & Compensation Configuration State (Phase 2 FR-501, FR-504)
  const [selectedDriverType, setSelectedDriverType] = useState<string>(
    (driver.driverType === 'COMMISSION' ? 'COMMISSION_FULL_TIME' : driver.driverType) || 'COMMISSION_FULL_TIME'
  )
  const [salaryAmount, setSalaryAmount] = useState<string>(
    driver.monthlySalary != null ? String(driver.monthlySalary) : ''
  )
  const [salaryPercentage, setSalaryPercentage] = useState<number>(
    Number(driver.salaryPayoutPercent ?? driver.salaryPercentageOverride ?? 25)
  )

  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const driverRegions = getDriverRegionNames(driver, regionsData?.items)
  const { role, can, isSuperAdmin } = usePermission()
  const { canViewPrices } = usePriceVisibility()
  const canManageDriver = can('drivers:onboard')
  const canReadKyc = canManageDriver || role === 'LEAD_HEAD'
  const canEditCompensation = isSuperAdmin || role === 'ADMIN'
  const canProposePercentage = (role === 'HR' || role === 'ACCOUNTS') && driver.driverType === 'SALARIED'
  const updateProfileMutation = useUpdateDriverProfile()
  const proposePercentage = useCreateApprovalMutation()

  const handleProposePercentage = () => {
    if (!canProposePercentage) return
    proposePercentage.mutate({
      requestType: 'DRIVER_SALARY_CHANGE',
      targetType: 'DRIVER',
      targetId: driver.id,
      payloadJson: { salaryPayoutPercent: salaryPercentage },
    })
  }

  const handleSaveConfiguration = async () => {
    if (!canEditCompensation) return

    let mappedType = selectedDriverType
    if (mappedType === 'COMMISSION_FULL_TIME' || mappedType === 'COMMISSION_PART_TIME') {
      mappedType = 'COMMISSION'
    }

    const isSalaried = mappedType === 'SALARIED'
    const numericSalary = salaryAmount ? Number(salaryAmount) : null

    if (isSalaried && (!numericSalary || numericSalary <= 0)) {
      toast.error('Please enter a valid monthly salary greater than 0 for Salaried drivers.')
      return
    }

    try {
      // Admin/staff cannot assign or edit driver regions (driver choice & preference only)
      await updateProfileMutation.mutateAsync({
        driverId: driver.id,
        payload: {
          driverType: mappedType,
          monthlySalary: isSalaried ? numericSalary : null,
          salaryPayoutPercent: isSalaried ? salaryPercentage : undefined,
        },
      })
      toast.success('Driver profile settings saved.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save driver profile settings.'))
    }
  }

  const bank = useDriverBankDetails(driver.id, { enabled: canReadKyc })
  const documents = useOnboardingDocuments(driver.id, { enabled: canReadKyc && activeTab === 'KYC' })
  const availability = useDriverAvailability(driver.id, { enabled: activeTab === 'CALENDAR' })
  const bankDetails = bank.data
  const onboardingData = documents.data
  const availabilityData = availability.data
  const reviewBankMutation = useReviewDriverBank()
  const approveDocMutation = useApproveDocument()
  const rejectDocMutation = useRejectDocument()

  const handleApproveDocument = async (doc: DriverDocumentItem) => {
    if (!canManageDriver) return
    try {
      await approveDocMutation.mutateAsync({
        driverId: driver.id,
        documentType: doc.documentType,
        side: doc.side,
      })
      toast.success(`${doc.documentType.replace(/_/g, ' ')} verified successfully.`)
      setIsDocModalOpen(false)
      setViewingDoc(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to verify document.'))
    }
  }

  const handleRejectDocument = async (doc: DriverDocumentItem, reason: string) => {
    if (!canManageDriver) return
    try {
      await rejectDocMutation.mutateAsync({
        driverId: driver.id,
        documentType: doc.documentType,
        side: doc.side,
        rejectionReason: reason,
      })
      toast.success(`${doc.documentType.replace(/_/g, ' ')} rejected.`)
      setIsDocModalOpen(false)
      setViewingDoc(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to reject document.'))
    }
  }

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
      status: (onboardingData.bankDocument.status as DriverDocumentStatus) || 'PENDING_REVIEW',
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
    (bankDetails?.passbookImageUrl || bankDetails?.passbookDocumentStatus)
  ) {
    passbookDoc = {
      id: 'passbook-doc',
      documentType: 'PASSBOOK',
      side: 'SINGLE',
      status: (bankDetails?.passbookDocumentStatus as DriverDocumentStatus) || 'PENDING_REVIEW',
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

  const effectiveUnavailableDates = availabilityData?.unavailableDates ?? driver.unavailableDates ?? []
  const effectiveTripAssignedDates = availabilityData?.tripAssignedDates ?? driver.tripAssignedDates ?? []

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
    if (norm === 'RE_UPLOADED') {
      return (
        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200 uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
          <RotateCcw className="w-3 h-3 text-indigo-600" />
          Re-uploaded
        </span>
      )
    }
    if (
      norm === 'PENDING_REVIEW' ||
      norm === 'UPLOADED' ||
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

  const initials = (driver.fullName?.trim() || 'DR').slice(0, 2).toUpperCase()
  const location = [driver.locality, driver.district, driver.pincode].filter(Boolean).join(', ')

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-border flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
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
              {location && <p className="mt-1 text-sm text-text-muted">{location}</p>}
            </div>
          </div>

          {isSuspended ? (
            canEditCompensation && (
              <Button variant="outline" size="sm" onClick={() => setIsReactivateModalOpen(true)}>
                Reactivate Driver
              </Button>
            )
          ) : (
            canManageDriver && (
              <Button variant="danger" size="sm" onClick={() => setIsSuspendModalOpen(true)}>
                Suspend Account
              </Button>
            )
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border bg-gray-50/70 px-4 sm:px-6 overflow-x-auto scrollbar-none shrink-0">
          {([
            { id: 'OVERVIEW', label: 'Profile' },
            ...(canReadKyc ? [{ id: 'KYC', label: 'KYC Documents' } as const] : []),
            { id: 'CALENDAR', label: 'Availability & Shifts' },
          ] as const).map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(tab.id)}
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
        <div className="p-4 sm:p-6">
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              {/* Quick Stat Tiles */}
              <dl className={`grid gap-3 ${canViewPrices && driver.walletBalance != null ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                {[
                  { label: 'Total Trips', count: driver.totalTrips },
                  { label: 'Completed Trips', count: driver.completedTrips },
                  { label: 'Ongoing Trips', count: driver.ongoingTrips },
                ].map(({ label, count }) => (
                  <div key={label} className="p-3.5 bg-gray-50 rounded-xl border border-border text-center">
                    <dt className="text-[10px] font-semibold uppercase text-text-muted">{label}</dt>
                    <dd className="text-lg font-bold text-text mt-0.5">{count?.toLocaleString('en-IN') ?? '—'}</dd>
                  </div>
                ))}
                {canViewPrices && driver.walletBalance != null && (
                  <div className="p-3.5 bg-gray-50 rounded-xl border border-border text-center">
                    <dt className="text-[10px] font-semibold uppercase text-text-muted">Wallet Balance</dt>
                    <dd className="text-lg font-bold text-primary mt-0.5">
                      ₹{Number(driver.walletBalance).toLocaleString('en-IN')}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Suspension Banner if Suspended */}
              {isSuspended && driver.suspensionReason && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-950 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-rose-900">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    Account Suspended on {driver.suspendedAt ? new Date(driver.suspendedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Recent'}
                  </div>
                  <p className="text-rose-800">{driver.suspensionReason}</p>
                </div>
              )}

              <div className={`grid items-start gap-6 ${canReadKyc ? 'lg:grid-cols-2' : ''}`}>
                {/* Banking & Settlement */}
                {canReadKyc && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-gray-400" />
                      Direct Settlement Details
                    </h3>
                    {bank.isLoading && <Spinner ariaLabel="Loading bank details" />}
                    {bank.isError && (
                      <Alert variant="error" title="Could not load bank details">
                        <Button variant="outline" size="sm" className="mt-2" onClick={() => void bank.refetch()}>Retry</Button>
                      </Alert>
                    )}
                    <div className="p-4 bg-surface rounded-xl border border-border grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-text-muted">Bank Account Name:</span>
                        <p className="font-medium text-text mt-0.5">
                          {bankDetails?.accountHolderName || driver.bankAccountName || 'Not provided'}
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
                              'Not provided'
                          ).replace(/_/g, ' ')}
                        </p>
                      </div>
                      {canManageDriver && bankVerificationStatus &&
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
                )}

                {/* Driver Type & Employment Configuration (Phase 2 FR-501, FR-504) */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-gray-400" />
                    Driver Type & Employment Configuration
                  </h3>
                  <div className="p-4 bg-surface rounded-xl border border-border space-y-4 text-xs">
                    {/* Driver Type Selector */}
                    <div>
                      <label className="text-text-muted block font-medium mb-1.5">Employment & Payout Model:</label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'SALARIED', label: 'Salaried + %' },
                          { id: 'COMMISSION_FULL_TIME', label: 'Commission (Full-Time)' },
                          { id: 'COMMISSION_PART_TIME', label: 'Commission (Part-Time)' },
                          { id: 'OUTSOURCED', label: 'Outsourced / Partner' },
                        ].map((type) => (
                          <button
                            key={type.id}
                            type="button"
                            onClick={() => setSelectedDriverType(type.id)}
                            disabled={!canEditCompensation}
                            className={`p-2.5 rounded-lg border text-left font-medium transition-all cursor-pointer ${
                              selectedDriverType === type.id
                                ? 'bg-purple-50 border-primary text-primary font-bold shadow-2xs'
                                : 'border-border bg-page hover:bg-surface text-text'
                            }`}
                          >
                            {type.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Salaried Configuration */}
                    {selectedDriverType === 'SALARIED' && (canViewPrices || canProposePercentage) && (
                      <div className="p-3 bg-purple-50/50 border border-purple-200/80 rounded-lg space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          {canViewPrices && (
                            <div>
                              <label className="text-[11px] text-text-muted font-medium block mb-1">
                                Monthly Base Salary (₹)
                              </label>
                              <input
                                type="number"
                                value={salaryAmount}
                                disabled={!canEditCompensation}
                                onChange={(e) => setSalaryAmount(e.target.value)}
                                placeholder="e.g. 25000"
                                className="w-full text-xs p-2 bg-white border border-border rounded-lg"
                              />
                            </div>
                          )}
                          <div>
                            <label className="text-[11px] text-text-muted font-medium block mb-1">
                              Trip Payout % Override (FR-504)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={salaryPercentage}
                                disabled={!canEditCompensation && !canProposePercentage}
                                onChange={(e) => setSalaryPercentage(Number(e.target.value))}
                                className="w-full text-xs p-2 bg-white border border-border rounded-lg"
                              />
                              <span className="font-bold text-text-muted">%</span>
                            </div>
                          </div>
                        </div>
                        <p className="text-[10px] text-text-muted">
                          Default is 25% of driver per-km rate chart plus fixed monthly salary.
                        </p>
                      </div>
                    )}

                    {/* Operating Regions (Driver's Choice & Preference - Read-Only) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-text-muted block font-medium">
                          Operating Regions (Driver Preference):
                        </label>
                        <span className="text-[10px] text-text-muted">
                          {driverRegions.length} region(s) selected
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-2.5 border border-border/70 rounded-lg bg-page">
                        {driverRegions.length === 0 ? (
                          <p className="text-[11px] text-text-muted italic px-1">
                            No operating regions selected by driver.
                          </p>
                        ) : (
                          driverRegions.map((regionName, idx) => (
                            <span
                              key={`${regionName}-${idx}`}
                              className="text-xs px-2.5 py-1 rounded-md border font-medium flex items-center gap-1 bg-purple-50 text-primary border-purple-200/80 shadow-2xs"
                            >
                              <MapPin className="w-3 h-3 text-primary shrink-0" />
                              <span>{regionName}</span>
                            </span>
                          ))
                        )}
                      </div>
                      <p className="text-[11px] text-text-muted mt-1.5 flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        Operating regions are chosen directly by the driver according to their preference and cannot be assigned or edited by admin or staff.
                      </p>
                    </div>

                    {(canEditCompensation || canProposePercentage) && (
                    <div className="pt-2 flex justify-end">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={canProposePercentage ? handleProposePercentage : handleSaveConfiguration}
                        disabled={updateProfileMutation.isPending || proposePercentage.isPending ||
                          (canProposePercentage && (salaryPercentage < 0 || salaryPercentage > 100))}
                        className="text-xs font-semibold"
                      >
                        {updateProfileMutation.isPending || proposePercentage.isPending ? 'Saving…'
                          : canProposePercentage ? 'Submit percentage for approval' : 'Save Profile Settings'}
                      </Button>
                    </div>
                    )}
                  </div>
                </div>
              </div>
              {children}
            </div>
          )}

          {activeTab === 'KYC' && canReadKyc && (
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

              {documents.isLoading && <Spinner ariaLabel="Loading KYC documents" />}
              {documents.isError && (
                <Alert variant="error" title="Could not load KYC documents">
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void documents.refetch()}>Retry</Button>
                </Alert>
              )}
              {allKycDocs.length > 0 ? (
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
              ) : !documents.isLoading && !documents.isError && (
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

              {availability.isError && (
                <Alert variant="error" title="Could not load the latest availability">
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void availability.refetch()}>Retry</Button>
                </Alert>
              )}
              {availability.isLoading && !effectiveUnavailableDates.length && !effectiveTripAssignedDates.length ? (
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

      </div>

      {/* Suspend Driver Modal */}
      <SuspendDriverModal
        driver={driver}
        isOpen={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        onSuccess={() => setIsSuspendModalOpen(false)}
      />

      {/* Reactivate Driver Modal */}
      <ReactivateDriverModal
        driver={driver}
        isOpen={isReactivateModalOpen}
        onClose={() => setIsReactivateModalOpen(false)}
        onSuccess={() => setIsReactivateModalOpen(false)}
      />

      {/* Verified Document Preview & Inspection Modal */}
      <DocumentViewerModal
        documentItem={viewingDoc}
        driverName={displayName}
        driverId={driver.id}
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
        onApprove={canManageDriver ? handleApproveDocument : undefined}
        onReject={canManageDriver ? handleRejectDocument : undefined}
        isSubmitting={approveDocMutation.isPending || rejectDocMutation.isPending}
      />
    </>
  )
}
