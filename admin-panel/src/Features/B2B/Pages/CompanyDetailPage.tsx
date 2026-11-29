import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  Clock,
  Car,
  PackageCheck,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  FileText,
  XCircle,
  CreditCard,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { COMPANIES } from '@/Lib/Constants'
import {
  useCompany,
  useCompanyDetails,
  useCompanyCreditStatus,
  useClientPriceChart,
} from '@/Features/B2B/Hooks/UseCompanyQueries'
import { ClientPriceChartModal } from '@/Features/B2B/Components/ClientPriceChartModal'
import { CreditLimitModal } from '@/Features/B2B/Components/CreditLimitModal'
import { CreditAdjustmentModal } from '@/Features/B2B/Components/CreditAdjustmentModal'
import { CreditHistoryModal } from '@/Features/B2B/Components/CreditHistoryModal'
import { EditCompanyModal } from '@/Features/B2B/Components/EditCompanyModal'
import { SuspendCompanyModal } from '@/Features/B2B/Components/SuspendCompanyModal'
import { CompanyCreditSection } from '@/Features/B2B/Components/CompanyCreditSection'
import { CompanyRateChartSection } from '@/Features/B2B/Components/CompanyRateChartSection'
import { useApprovals } from '@/Features/Approvals/Hooks/UseApprovalsQueries'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { formatCurrency, formatIndianNumber } from '@/Features/Reports/Utils/Formatters'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

function formatDate(isoString?: string | null): string {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    const day = d.toLocaleDateString('en-GB', { day: '2-digit' })
    const month = d.toLocaleDateString('en-GB', { month: 'short' })
    const year = d.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return isoString
  }
}

export function CompanyDetailPage() {
  const { companyId = '' } = useParams<{ companyId: string }>()
  const navigate = useNavigate()
  const [copiedId, setCopiedId] = useState(false)

  const {
    data: companyData,
    isLoading: isLoadingCompany,
    refetch: refetchCompany,
  } = useCompany(companyId)

  const {
    data: details,
    isLoading: isLoadingDetails,
    isError,
    refetch: refetchDetails,
    isFetching,
  } = useCompanyDetails(companyId || null)

  const { data: creditStatus, isLoading: isLoadingCredit } = useCompanyCreditStatus(
    companyId || null,
    { enabled: Boolean(companyId) }
  )
  const { data: priceChart, isLoading: isLoadingPriceChart } = useClientPriceChart(
    companyId || undefined,
    { enabled: Boolean(companyId) }
  )

  const [isPriceChartModalOpen, setIsPriceChartModalOpen] = useState(false)
  const [isCreditLimitModalOpen, setIsCreditLimitModalOpen] = useState(false)
  const [isCreditAdjustmentModalOpen, setIsCreditAdjustmentModalOpen] = useState(false)
  const [isCreditHistoryModalOpen, setIsCreditHistoryModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [targetStatusModal, setTargetStatusModal] = useState<CompanyStatus | null>(null)

  const { role, isSuperAdmin, can } = usePermission()
  const canRecordCreditAdjustment =
    isSuperAdmin || role === 'ADMIN' || role === 'ACCOUNTS'
  const canEditCompany = role !== 'LEAD_HEAD'
  const canViewApprovals = can('approvals:view')

  const { data: pendingApprovalsData } = useApprovals(
    { status: 'PENDING', limit: 100 },
    { enabled: canViewApprovals && Boolean(companyId) }
  )
  const pendingApprovals = pendingApprovalsData?.items || []
  const pendingCreditLimitApproval =
    pendingApprovals.find(
      (a) => a.requestType === 'COMPANY_CREDIT_LIMIT' && a.targetId === companyId
    ) ?? null
  const pendingPriceChartApproval =
    pendingApprovals.find(
      (a) => a.requestType === 'CLIENT_PRICE_CHART' && a.targetId === companyId
    ) ?? null

  const handleCopyId = () => {
    if (!companyId) return
    navigator.clipboard.writeText(companyId)
    setCopiedId(true)
    setTimeout(() => setCopiedId(false), 2000)
  }

  const isLoading = (isLoadingDetails || isLoadingCompany) && !details && !companyData

  // Build fallback Company object for modals if details loaded before base company
  const activeCompany: Company | null =
    companyData ??
    (details
      ? {
          id: details.id,
          name: details.companyName,
          gstin: '',
          billingAddress: details.billingAddress || details.address,
          status: details.isSuspended ? 'SUSPENDED' : details.isActive ? 'ACTIVE' : 'PENDING',
          notes: details.notes ?? undefined,
          createdAt: details.createdAt,
          updatedAt: details.updatedAt,
          spoc: {
            name: details.contactName || details.contactPerson,
            email: details.contactEmail,
            phone: details.contactNumber || details.contactPhone,
          },
          activeCommissionConfig: {
            id: '',
            companyId: details.id,
            driverSharePct: details.driverSplitPercent,
            hiredSharePct: details.companySplitPercent,
            effectiveFrom: details.createdAt,
            status: 'ACTIVE',
          },
        }
      : null)

  const companyName = details?.companyName || companyData?.name || 'Company Details'
  const isSuspended = details ? details.isSuspended : companyData?.status === 'SUSPENDED'
  const isActive = details ? details.isActive : companyData?.status === 'ACTIVE'
  const isPending = Boolean(details || companyData) && !isSuspended && !isActive

  const contactName =
    details?.contactName || details?.contactPerson || companyData?.spoc?.name || 'Unassigned'
  const contactEmail = details?.contactEmail || companyData?.spoc?.email || '—'
  const contactPhone =
    details?.contactNumber || details?.contactPhone || companyData?.spoc?.phone || '—'
  const billingAddress =
    details?.billingAddress || details?.address || companyData?.billingAddress || '—'
  const notes = details?.notes !== undefined ? details.notes : companyData?.notes

  const totalOrders = details?.totalOrders ?? companyData?.totalOrdersCount ?? 0
  const completedOrders = details?.completedOrders ?? 0
  const rejectedOrders = details?.rejectedOrders ?? 0
  const cancelledOrders = details?.cancelledOrders ?? 0
  const inFlightOrders = details
    ? Math.max(0, totalOrders - completedOrders - rejectedOrders - cancelledOrders)
    : (companyData?.activeTripsCount ?? 0)

  const totalTripAmount = details?.totalTripAmount ?? 0
  const averageTripAmount = details?.averageTripAmount ?? null
  const vehicles = details?.vehicles ?? []
  const completionPct = totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0

  return (
    <div className="space-y-6 font-sans">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(COMPANIES)}
            aria-label="Back to Companies"
            className="p-2.5 rounded-xl bg-surface border border-border text-text-muted hover:text-text hover:bg-gray-50 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center font-extrabold text-primary text-base shrink-0">
            {companyName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0].toUpperCase())
              .join('') || <Building2 className="w-6 h-6" />}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {(details || companyData) && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isSuspended
                      ? 'bg-rose-50 text-rose-700 border-rose-200/70'
                      : isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                        : 'bg-amber-50 text-amber-700 border-amber-200/70'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSuspended ? 'bg-rose-500' : isActive ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>{isSuspended ? 'Suspended' : isActive ? 'Active Corporate' : 'Invited'}</span>
                </span>
              )}

              {companyId && (
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-text-muted bg-surface border border-border hover:bg-gray-50 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                  title="Click to copy company ID"
                >
                  <span>{companyId.slice(0, 8)}...</span>
                  {copiedId ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                </button>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight truncate">
              {companyName}
            </h1>
          </div>
        </div>

        {activeCompany && canEditCompany && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              className="bg-primary hover:bg-primary-hover text-white cursor-pointer text-xs font-semibold"
              onClick={() => setIsPriceChartModalOpen(true)}
            >
              <IndianRupee className="w-3.5 h-3.5 mr-1.5" />
              <span>Rate Chart</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="cursor-pointer text-xs font-semibold"
              onClick={() => setIsCreditLimitModalOpen(true)}
            >
              <CreditCard className="w-3.5 h-3.5 mr-1.5" />
              <span>Credit Limit</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="cursor-pointer text-xs font-semibold"
              onClick={() => setIsEditModalOpen(true)}
            >
              <Pencil className="w-3.5 h-3.5 mr-1.5" />
              <span>Edit</span>
            </Button>
            <Button
              variant={isSuspended ? 'primary' : 'danger'}
              size="sm"
              className="cursor-pointer text-xs font-semibold"
              onClick={() => setTargetStatusModal(isSuspended ? 'ACTIVE' : 'SUSPENDED')}
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  <span>Reactivate</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 mr-1.5" />
                  <span>Suspend</span>
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Status Notice Banners */}
      {isSuspended && (
        <div className="p-4 sm:p-5 bg-rose-50/80 border border-rose-200/80 rounded-2xl space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-700 uppercase tracking-wide">
            <ShieldAlert className="w-4 h-4" />
            <span>Account Suspended</span>
          </div>
          <p className="text-xs text-rose-600 leading-relaxed">
            New transport order creation is blocked. Existing in-flight trips will continue unaffected until fulfillment.
          </p>
        </div>
      )}

      {isPending && (
        <div className="p-4 sm:p-5 bg-amber-50/80 border border-amber-200/80 rounded-2xl space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase tracking-wide">
            <Clock className="w-4 h-4" />
            <span>Invited</span>
          </div>
          <p className="text-xs text-amber-700 leading-relaxed">
            Company credentials have been generated. The account activates automatically once the company signs in and sets a permanent password.
          </p>
        </div>
      )}

      {isLoading ? (
        <div
          className="space-y-6 animate-pulse"
          role="status"
          aria-busy="true"
          aria-label="Loading company details"
          data-testid="company-details-loading"
        >
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200/70" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="h-44 rounded-2xl bg-slate-200/70" />
              <div className="h-44 rounded-2xl bg-slate-200/70" />
            </div>
            <div className="lg:col-span-5 space-y-6">
              <div className="h-44 rounded-2xl bg-slate-200/70" />
              <div className="h-36 rounded-2xl bg-slate-200/70" />
            </div>
          </div>
        </div>
      ) : isError && !details && !companyData ? (
        <div
          className="flex flex-col items-center justify-center p-10 rounded-2xl border border-border bg-surface text-center space-y-3"
          data-testid="company-details-error"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-600 border border-rose-200">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-text">Unable to load company details</h2>
            <p className="mt-1 text-xs text-text-muted max-w-sm">
              An error occurred while fetching company metrics. Please try again.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              refetchDetails()
              refetchCompany()
            }}
            disabled={isFetching}
            className="mt-2 cursor-pointer"
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin mr-1.5' : 'mr-1.5'} />
            <span>{isFetching ? 'Retrying...' : 'Retry'}</span>
          </Button>
        </div>
      ) : (
        <>
          {/* KPI Summary Row */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="flex items-center gap-1.5 text-text-muted text-xs font-medium">
                <IndianRupee className="w-3.5 h-3.5 text-primary" />
                <span>Commercial Billed</span>
              </div>
              <p className="text-xl font-extrabold text-text mt-1 tracking-tight">
                {formatCurrency(totalTripAmount)}
              </p>
              <span className="text-[11px] text-text-muted font-medium block mt-0.5 truncate">
                {averageTripAmount !== null
                  ? `Avg ${formatCurrency(averageTripAmount)}/trip`
                  : 'No billed trips'}
              </span>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="flex items-center gap-1.5 text-text-muted text-xs font-medium">
                <PackageCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Total Orders</span>
              </div>
              <p className="text-xl font-extrabold text-text mt-1 tracking-tight">
                {formatIndianNumber(totalOrders)}
              </p>
              <span className="text-[11px] text-text-muted font-medium block mt-0.5 truncate">
                {completedOrders} fulfilled
              </span>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="flex items-center gap-1.5 text-text-muted text-xs font-medium">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>Active In-Flight Trips</span>
              </div>
              <p className="text-xl font-extrabold text-text mt-1 tracking-tight">
                {inFlightOrders}
              </p>
              <span className="text-[11px] text-emerald-600 font-medium block mt-0.5 truncate">
                {completionPct}% fulfillment
              </span>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="flex items-center gap-1.5 text-text-muted text-xs font-medium">
                <Car className="w-3.5 h-3.5 text-primary" />
                <span>Fleet Roster</span>
              </div>
              <p className="text-xl font-extrabold text-text mt-1 tracking-tight">
                {vehicles.length}
              </p>
              <span className="text-[11px] text-text-muted font-medium block mt-0.5 truncate">
                vehicles allocated
              </span>
            </div>
          </div>

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <CompanyCreditSection
                creditStatus={creditStatus}
                isLoading={isLoadingCredit}
                regions={companyData?.regions}
                pendingApproval={pendingCreditLimitApproval}
                canRecordAdjustment={canRecordCreditAdjustment}
                onOpenHistory={() => setIsCreditHistoryModalOpen(true)}
                onOpenAdjustment={() => setIsCreditAdjustmentModalOpen(true)}
                onOpenLimit={canEditCompany ? () => setIsCreditLimitModalOpen(true) : undefined}
              />

              <CompanyRateChartSection
                companyName={companyName}
                priceChart={priceChart}
                isLoading={isLoadingPriceChart}
                pendingApproval={pendingPriceChartApproval}
                onConfigure={canEditCompany ? () => setIsPriceChartModalOpen(true) : undefined}
              />

              {/* Order Lifecycle Distribution */}
              <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Order Lifecycle Distribution
                  </h2>
                  <span className="text-xs font-bold text-text">{totalOrders} Total Orders</span>
                </div>

                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                  {totalOrders > 0 ? (
                    <>
                      <div
                        className="bg-emerald-500 h-full transition-all duration-300"
                        style={{ width: `${(completedOrders / totalOrders) * 100}%` }}
                        title={`Completed: ${completedOrders}`}
                      />
                      <div
                        className="bg-blue-500 h-full transition-all duration-300"
                        style={{ width: `${(inFlightOrders / totalOrders) * 100}%` }}
                        title={`In Flight: ${inFlightOrders}`}
                      />
                      <div
                        className="bg-amber-500 h-full transition-all duration-300"
                        style={{ width: `${(rejectedOrders / totalOrders) * 100}%` }}
                        title={`Rejected: ${rejectedOrders}`}
                      />
                      <div
                        className="bg-rose-500 h-full transition-all duration-300"
                        style={{ width: `${(cancelledOrders / totalOrders) * 100}%` }}
                        title={`Cancelled: ${cancelledOrders}`}
                      />
                    </>
                  ) : (
                    <div className="w-full bg-slate-200 h-full" />
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <div className="truncate">
                      <span className="text-[11px] text-text-muted block">Completed</span>
                      <span className="font-bold text-text">{completedOrders}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <div className="truncate">
                      <span className="text-[11px] text-text-muted block">In Flight</span>
                      <span className="font-bold text-text">{inFlightOrders}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50/60 border border-amber-100">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <div className="truncate">
                      <span className="text-[11px] text-text-muted block">Rejected</span>
                      <span className="font-bold text-text">{rejectedOrders}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50/60 border border-rose-100">
                    <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <div className="truncate">
                      <span className="text-[11px] text-text-muted block">Cancelled</span>
                      <span className="font-bold text-text">{cancelledOrders}</span>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {/* Corporate Billing Information */}
              <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-3.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Corporate Billing Information
                </h2>
                <div className="space-y-3 text-xs divide-y divide-border">
                  <div className="flex items-start justify-between gap-4 pt-1">
                    <span className="text-text-muted font-medium">Legal Name</span>
                    <span className="font-semibold text-text text-right">{companyName}</span>
                  </div>
                  <div className="flex items-start justify-between gap-4 pt-2.5">
                    <span className="text-text-muted font-medium flex items-center gap-1.5 shrink-0">
                      <MapPin className="w-3.5 h-3.5" /> Billing Address
                    </span>
                    <span className="text-text text-right max-w-xs leading-relaxed">
                      {billingAddress}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5">
                    <span className="text-text-muted font-medium flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Registered Date
                    </span>
                    <span className="text-text font-medium">
                      {formatDate(details?.createdAt || companyData?.createdAt)}
                    </span>
                  </div>
                  {(details?.updatedAt || companyData?.updatedAt) && (
                    <div className="flex items-center justify-between gap-4 pt-2.5">
                      <span className="text-text-muted font-medium">Last Profile Update</span>
                      <span className="text-text font-medium">
                        {formatDate(details?.updatedAt || companyData?.updatedAt)}
                      </span>
                    </div>
                  )}
                </div>
              </section>

              {/* Primary SPOC */}
              <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-3.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Primary Single Point of Contact (SPOC)
                </h2>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-text-muted font-medium">Contact Person</span>
                    <span className="font-semibold text-text">{contactName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-text-muted font-medium flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" /> Work Email
                    </span>
                    {contactEmail !== '—' ? (
                      <a
                        href={`mailto:${contactEmail}`}
                        className="text-primary font-medium hover:underline truncate max-w-xs"
                      >
                        {contactEmail}
                      </a>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-text-muted font-medium flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> Phone Number
                    </span>
                    {contactPhone !== '—' ? (
                      <a
                        href={`tel:${contactPhone}`}
                        className="text-text font-mono hover:text-primary transition-colors"
                      >
                        {contactPhone}
                      </a>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </div>
                </div>
              </section>

              {/* Registered Fleet Vehicles */}
              <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
                    <Car className="w-4 h-4 text-primary" />
                    <span>Registered Fleet Vehicles</span>
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    {vehicles.length} {vehicles.length === 1 ? 'Vehicle' : 'Vehicles'}
                  </span>
                </div>

                {vehicles.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-border bg-page/40 text-center text-xs text-text-muted">
                    No vehicles registered under this company yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                    {vehicles.map((v, idx) => (
                      <div
                        key={`${v.number}-${idx}`}
                        className="p-3 bg-surface hover:bg-page/60 flex items-center justify-between gap-3 transition-colors text-xs"
                      >
                        <div className="flex items-center gap-3 truncate">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Car className="w-4 h-4" />
                          </div>
                          <div className="truncate">
                            <span className="font-bold text-text block truncate">{v.name}</span>
                            <span className="text-[11px] text-text-muted">Allocated Fleet Unit</span>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-page text-text border border-border shrink-0">
                          {v.number}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Operational Notes */}
              {notes && (
                <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Operational Notes</span>
                  </h2>
                  <p className="text-xs text-text leading-relaxed">{notes}</p>
                </section>
              )}
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      {activeCompany && (
        <>
          <ClientPriceChartModal
            isOpen={isPriceChartModalOpen}
            onClose={() => setIsPriceChartModalOpen(false)}
            company={activeCompany}
          />
          <CreditLimitModal
            isOpen={isCreditLimitModalOpen}
            onClose={() => setIsCreditLimitModalOpen(false)}
            company={activeCompany}
            pendingApproval={pendingCreditLimitApproval}
          />
          <CreditAdjustmentModal
            isOpen={isCreditAdjustmentModalOpen}
            onClose={() => setIsCreditAdjustmentModalOpen(false)}
            company={activeCompany}
          />
          <CreditHistoryModal
            isOpen={isCreditHistoryModalOpen}
            onClose={() => setIsCreditHistoryModalOpen(false)}
            company={activeCompany}
          />
          <EditCompanyModal
            company={activeCompany}
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSuccess={() => {
              refetchCompany()
              refetchDetails()
            }}
          />
          {targetStatusModal && (
            <SuspendCompanyModal
              company={activeCompany}
              targetStatus={targetStatusModal}
              isOpen={Boolean(targetStatusModal)}
              onClose={() => setTargetStatusModal(null)}
              onSuccess={() => {
                refetchCompany()
                refetchDetails()
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
