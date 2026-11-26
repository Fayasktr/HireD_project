import React, { useState } from 'react'
import {
  X,
  Building2,
  Mail,
  Phone,
  SlidersHorizontal,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  Clock,
  Car,
  PackageCheck,
  Percent,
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
import {
  useCompanyDetails,
  useCompanyCreditStatus,
  useClientPriceChart,
} from '@/Features/B2B/Hooks/UseCompanyQueries'
import { ClientPriceChartModal } from '@/Features/B2B/Components/ClientPriceChartModal'
import { CreditLimitModal } from '@/Features/B2B/Components/CreditLimitModal'
import { formatCurrency, formatIndianNumber } from '@/Features/Reports/Utils/Formatters'
import type { Company, CompanyStatus } from '@/Features/B2B/Types'

interface CompanyDetailDrawerProps {
  company: Company | null
  isOpen: boolean
  onClose: () => void
  onEdit: (company: Company) => void
  onConfigCommission: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
}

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

export const CompanyDetailDrawer: React.FC<CompanyDetailDrawerProps> = ({
  company,
  isOpen,
  onClose,
  onEdit,
  onConfigCommission,
  onToggleStatus,
}) => {
  const [copiedId, setCopiedId] = useState(false)

  const companyId = isOpen && company ? company.id : null
  const {
    data: details,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useCompanyDetails(companyId)

  const { data: creditStatus, isLoading: isLoadingCredit } = useCompanyCreditStatus(companyId, {
    enabled: Boolean(companyId),
  })
  const { data: priceChart, isLoading: isLoadingPriceChart } = useClientPriceChart(company?.id, {
    enabled: Boolean(company?.id),
  })

  const [isPriceChartModalOpen, setIsPriceChartModalOpen] = useState(false)
  const [isCreditLimitModalOpen, setIsCreditLimitModalOpen] = useState(false)

  if (!isOpen || !company) return null

  const handleCopyId = () => {
    if (!company.id) return
    navigator.clipboard.writeText(company.id)
    setCopiedId(true)
    setTimeout(() => setCopiedId(false), 2000)
  }

  // Authoritative data resolution from /api/v1/admin/companies/:id/details with company fallback
  const companyName = details?.companyName || company.name
  const isActive = details ? details.isActive : company.status === 'ACTIVE'
  const isSuspended = !isActive

  const driverPct = Number(
    details?.driverSplitPercent ??
      details?.payoutSplit?.driverPercent ??
      company.activeCommissionConfig?.driverSharePct ??
      30
  )
  const hiredPct = Number(
    details?.companySplitPercent ??
      details?.payoutSplit?.companyPercent ??
      company.activeCommissionConfig?.hiredSharePct ??
      70
  )

  const contactName = details?.contactName || details?.contactPerson || company.spoc?.name || 'Unassigned'
  const contactEmail = details?.contactEmail || company.spoc?.email || '—'
  const contactPhone = details?.contactNumber || details?.contactPhone || company.spoc?.phone || '—'
  const billingAddress = details?.billingAddress || details?.address || company.billingAddress || '—'
  const notes = details?.notes !== undefined ? details.notes : company.notes

  const totalOrders = details?.totalOrders ?? (company.totalOrdersCount ?? 142)
  const completedOrders = details?.completedOrders ?? 0
  const rejectedOrders = details?.rejectedOrders ?? 0
  const cancelledOrders = details?.cancelledOrders ?? 0
  const inFlightOrders = details
    ? Math.max(0, totalOrders - completedOrders - rejectedOrders - cancelledOrders)
    : (company.activeTripsCount ?? 5)

  const totalTripAmount = details?.totalTripAmount ?? 0
  const averageTripAmount = details?.averageTripAmount ?? null
  const vehicles = details?.vehicles ?? []

  const completionPct = totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-white border-l border-slate-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
          {/* Drawer Header */}
          <div className="p-4 sm:p-6 md:p-7 border-b border-slate-100 flex items-start justify-between bg-gradient-to-b from-purple-50/40 via-slate-50/30 to-white">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F3E8FA] border border-purple-200/80 flex items-center justify-center font-extrabold text-[#6F2794] text-base shrink-0 shadow-2xs">
                {companyName
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0].toUpperCase())
                  .join('') || <Building2 className="w-6 h-6" />}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      !isSuspended
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                        : 'bg-rose-50 text-rose-700 border-rose-200/70'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        !isSuspended ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                    <span>{!isSuspended ? 'Active Corporate' : 'Suspended'}</span>
                  </span>

                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-slate-500 bg-slate-100 hover:bg-slate-200/70 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                    title="Click to copy company ID"
                  >
                    <span>{company.id.slice(0, 8)}...</span>
                    {copiedId ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                  </button>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {companyName}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0 ml-4"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-7 space-y-6">
            {/* Suspended Account Notice */}
            {isSuspended && (
              <div className="p-4 sm:p-5 bg-rose-50/80 border border-rose-200/80 rounded-2xl space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-700 uppercase tracking-wide">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Account Suspended</span>
                </div>
                <p className="text-xs text-rose-600 leading-relaxed font-normal">
                  New transport order creation is blocked. Existing in-flight trips will continue unaffected until fulfillment.
                </p>
              </div>
            )}

            {/* Loading Shimmer State */}
            {isLoading && !details ? (
              <div className="space-y-6 animate-pulse" data-testid="company-details-loading">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-24 rounded-2xl bg-slate-100 p-4" />
                  ))}
                </div>
                <div className="h-32 rounded-2xl bg-slate-100" />
                <div className="h-40 rounded-2xl bg-slate-100" />
              </div>
            ) : isError && !details ? (
              /* Standard Error State with Retry Action */
              <div
                className="flex flex-col items-center justify-center p-8 rounded-2xl border border-slate-200 bg-slate-50/60 text-center space-y-3"
                data-testid="company-details-error"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-600 border border-rose-200">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Unable to load company details
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 max-w-sm">
                    An error occurred while fetching company metrics. Please try again.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="mt-2"
                >
                  <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
                  <span>{isFetching ? 'Retrying...' : 'Retry'}</span>
                </Button>
              </div>
            ) : (
              <>
                {/* 1. Commercial Financial Overview Tiles (4 KPI Cards) */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 w-full">
                  {/* Card 1: Total Trip Volume */}
                  <div className="p-4 rounded-2xl border border-purple-200/60 bg-gradient-to-br from-purple-50/50 via-white to-white shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                      <IndianRupee className="w-3.5 h-3.5 text-[#6F2794]" />
                      <span>Commercial Billed</span>
                    </div>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tracking-tight">
                      {formatCurrency(totalTripAmount)}
                    </p>
                    <span className="text-[10px] text-slate-500 font-medium block mt-0.5 truncate">
                      {averageTripAmount !== null ? `Avg ${formatCurrency(averageTripAmount)}/trip` : 'No billed trips'}
                    </span>
                  </div>

                  {/* Card 2: Total Orders */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                      <PackageCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>Total Orders</span>
                    </div>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tracking-tight">
                      {formatIndianNumber(totalOrders)}
                    </p>
                    <span className="text-[10px] text-slate-500 font-medium block mt-0.5 truncate">
                      {completedOrders} fulfilled
                    </span>
                  </div>

                  {/* Card 3: Active In-Flight Trips */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Active In-Flight Trips</span>
                    </div>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tracking-tight">
                      {inFlightOrders}
                    </p>
                    <span className="text-[10px] text-emerald-600 font-medium block mt-0.5 truncate">
                      {completionPct}% fulfillment
                    </span>
                  </div>

                  {/* Card 4: Registered Fleet */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                      <Car className="w-3.5 h-3.5 text-[#6F2794]" />
                      <span>Fleet Roster</span>
                    </div>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 tracking-tight">
                      {vehicles.length}
                    </p>
                    <span className="text-[10px] text-slate-500 font-medium block mt-0.5 truncate">
                      vehicles allocated
                    </span>
                  </div>
                </div>

                {/* 2. Order Fulfillment Progression Breakdown */}
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Order Lifecycle Distribution
                    </h3>
                    <span className="text-xs font-bold text-slate-700">
                      {totalOrders} Total Orders
                    </span>
                  </div>

                  {/* Multi-segment distribution bar */}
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

                  {/* Legend Pill Group */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-slate-500 block">Completed</span>
                        <span className="font-bold text-slate-900">{completedOrders}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-blue-50/60 border border-blue-100">
                      <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-slate-500 block">In Flight</span>
                        <span className="font-bold text-slate-900">{inFlightOrders}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-amber-50/60 border border-amber-100">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-slate-500 block">Rejected</span>
                        <span className="font-bold text-slate-900">{rejectedOrders}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-rose-50/60 border border-rose-100">
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-slate-500 block">Cancelled</span>
                        <span className="font-bold text-slate-900">{cancelledOrders}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Registered Fleet Vehicles */}
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Car className="w-4 h-4 text-[#6F2794]" />
                      <span>Registered Fleet Vehicles</span>
                    </h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F3E8FA] text-[#6F2794]">
                      {vehicles.length} {vehicles.length === 1 ? 'Vehicle' : 'Vehicles'}
                    </span>
                  </div>

                  {vehicles.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center text-xs text-slate-500">
                      No vehicles registered under this company yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 overflow-hidden">
                      {vehicles.map((v, idx) => (
                        <div
                          key={`${v.number}-${idx}`}
                          className="p-3 bg-white hover:bg-slate-50/80 flex items-center justify-between gap-3 transition-colors text-xs"
                        >
                          <div className="flex items-center gap-3 truncate">
                            <div className="w-8 h-8 rounded-lg bg-[#F3E8FA] text-[#6F2794] flex items-center justify-center shrink-0">
                              <Car className="w-4 h-4" />
                            </div>
                            <div className="truncate">
                              <span className="font-bold text-slate-900 block truncate">
                                {v.name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Allocated Fleet Unit
                              </span>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200/60 shrink-0">
                            {v.number}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Phase 2: Revolving Credit Status Card */}
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#6F2794]" />
                      <span>Revolving Credit Status</span>
                    </h3>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsCreditLimitModalOpen(true)}
                      className="text-xs py-1 px-2.5 h-auto cursor-pointer"
                    >
                      Adjust Limit
                    </Button>
                  </div>

                  {creditStatus ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-medium">Credit Limit</span>
                          <span className="font-extrabold text-sm text-slate-900 font-mono">
                            {formatCurrency(creditStatus.creditLimit)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-medium">Available Credit</span>
                          <span
                            className={`font-extrabold text-sm font-mono ${
                              creditStatus.availableCredit < 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {formatCurrency(creditStatus.availableCredit)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-medium">Billed Unpaid</span>
                          <span className="font-semibold text-slate-800 font-mono">
                            {formatCurrency(creditStatus.usedCredit)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-medium">In-Flight Reserved</span>
                          <span className="font-semibold text-slate-800 font-mono">
                            {formatCurrency(creditStatus.reservedCredit)}
                          </span>
                        </div>
                      </div>

                      {creditStatus.creditLimit > 0 && (
                        <div className="space-y-1">
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
                            <div
                              className={`h-full transition-all duration-300 ${
                                creditStatus.isCreditExceeded ? 'bg-rose-500' : 'bg-[#6F2794]'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    ((creditStatus.usedCredit + creditStatus.reservedCredit) /
                                      creditStatus.creditLimit) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] font-medium text-slate-500">
                            <span>
                              {Math.round(
                                ((creditStatus.usedCredit + creditStatus.reservedCredit) /
                                  creditStatus.creditLimit) *
                                  100
                              )}
                              % utilized
                            </span>
                            {creditStatus.isCreditExceeded ? (
                              <span className="text-rose-600 font-bold flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> Credit Limit Exceeded
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-medium">Normal Exposure</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-400">
                      {isLoadingCredit ? 'Loading revolving credit balance...' : 'No credit profile assigned.'}
                    </div>
                  )}
                </div>

                {/* 5. Phase 2: Client Per-Km Rate Chart Card */}
                <div className="p-5 rounded-2xl border border-purple-200/70 bg-gradient-to-br from-purple-50/40 via-white to-white shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                        <IndianRupee className="w-4 h-4 text-[#6F2794]" />
                        <span>Client Per-Km Rate Chart</span>
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          priceChart?.isDefault
                            ? 'bg-slate-100 text-slate-700 border-slate-200'
                            : 'bg-[#F3E8FA] text-[#6F2794] border-purple-200'
                        }`}
                      >
                        {priceChart?.isDefault ? 'Global Default' : 'Custom Override'}
                      </span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsPriceChartModalOpen(true)}
                      className="text-xs py-1 px-2.5 h-auto cursor-pointer"
                    >
                      Configure Rate Chart
                    </Button>
                  </div>

                  {priceChart && Array.isArray(priceChart.bands) && priceChart.bands.length > 0 ? (
                    <div className="space-y-2">
                      <div className="divide-y divide-purple-100/70 rounded-xl border border-purple-100 bg-white/90 overflow-hidden text-xs">
                        {priceChart.bands.map((b, i) => (
                          <div key={b.id || i} className="p-2.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">
                              {b.minDistanceKm} km {b.maxDistanceKm !== null ? `to ${b.maxDistanceKm} km` : 'and above'}
                            </span>
                            <div className="flex items-center gap-3 text-slate-500">
                              <span>
                                Base: <strong className="text-slate-800 font-mono">₹{b.baseFare}</strong>
                              </span>
                              <span>
                                Rate:{' '}
                                <strong className="text-[#6F2794] font-mono font-bold">
                                  ₹{b.ratePerKm}/km
                                </strong>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Applicable to all B2B bookings placed by {companyName}. Distance verified from reviewed odometer readings.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-400">
                      {isLoadingPriceChart ? 'Loading rate chart...' : 'Standard rate chart applies.'}
                    </div>
                  )}
                </div>

                {/* 6. Commercial Payout Split Card */}
                <div className="p-5 rounded-2xl border border-purple-200/70 bg-gradient-to-br from-purple-50/40 via-white to-white shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <Percent className="w-4 h-4 text-[#6F2794]" />
                      <span>Payout Split Structure</span>
                    </h3>
                    <span className="text-[11px] font-semibold text-[#6F2794] bg-[#F3E8FA] px-2.5 py-0.5 rounded-full border border-purple-200/50">
                      Contract Term
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 shadow-2xs">
                      <span className="text-xs font-medium text-emerald-600 block">Driver Share</span>
                      <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{driverPct}%</p>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 shadow-2xs">
                      <span className="text-xs font-medium text-[#6F2794] block">HireD Platform Share</span>
                      <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{hiredPct}%</p>
                    </div>
                  </div>

                  {/* Two-Tone Visual Bar */}
                  <div className="space-y-1.5">
                    <div className="w-full h-2.5 bg-purple-100 rounded-full overflow-hidden flex">
                      <div
                        className="bg-[#6F2794] h-full rounded-full transition-all duration-300"
                        style={{ width: `${driverPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                      <span>Driver: {driverPct}%</span>
                      <span>HireD Platform: {hiredPct}%</span>
                    </div>
                  </div>

                  {/* Settlement Preview on ₹10,000 standard booking */}
                  <div className="p-3.5 bg-white/95 rounded-xl border border-purple-100 text-xs space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      ₹10,000 Order Settlement Preview
                    </span>
                    <div className="flex justify-between font-semibold">
                      <span className="text-emerald-700">
                        Driver Receives: ₹{(10000 * (driverPct / 100)).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[#6F2794]">
                        Platform Retains: ₹{(10000 * (hiredPct / 100)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Corporate Profile & Billing Information */}
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white shadow-2xs space-y-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Corporate Billing & Tax Registration
                  </h3>
                  <div className="space-y-3 text-xs divide-y divide-slate-100">
                    <div className="flex items-start justify-between gap-4 pt-1">
                      <span className="text-slate-400 font-medium">Legal Name</span>
                      <span className="font-semibold text-slate-900 text-right">{companyName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 pt-2.5">
                      <span className="text-slate-400 font-medium">GSTIN</span>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {company.gstin || '—'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4 pt-2.5">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> Billing Address
                      </span>
                      <span className="text-slate-700 text-right max-w-xs leading-relaxed">
                        {billingAddress}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 pt-2.5">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> Registered Date
                      </span>
                      <span className="text-slate-700 font-medium">
                        {formatDate(details?.createdAt || company.createdAt)}
                      </span>
                    </div>
                    {details?.updatedAt && (
                      <div className="flex items-center justify-between gap-4 pt-2.5">
                        <span className="text-slate-400 font-medium">Last Profile Update</span>
                        <span className="text-slate-700 font-medium">
                          {formatDate(details.updatedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 6. Primary SPOC Contact Information */}
                <div className="p-5 rounded-2xl border border-slate-200/80 bg-white shadow-2xs space-y-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Primary Single Point of Contact (SPOC)
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Contact Person</span>
                      <span className="font-semibold text-slate-900">{contactName}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> Work Email
                      </span>
                      {contactEmail !== '—' ? (
                        <a
                          href={`mailto:${contactEmail}`}
                          className="text-[#6F2794] font-medium hover:underline truncate max-w-xs"
                        >
                          {contactEmail}
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" /> Phone Number
                      </span>
                      {contactPhone !== '—' ? (
                        <a
                          href={`tel:${contactPhone}`}
                          className="text-slate-800 font-mono hover:text-[#6F2794] transition-colors"
                        >
                          {contactPhone}
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 7. Operational Notes */}
                {notes && (
                  <div className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 shadow-2xs space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>Operational Notes</span>
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed font-normal">
                      {notes}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Drawer Actions Footer */}
          <div className="p-5 sm:p-6 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center gap-2.5">
            <Button
              className="flex-1 min-w-[130px] bg-[#6F2794] hover:bg-[#5B1F7A] text-white py-2.5 cursor-pointer shadow-xs text-xs font-semibold"
              onClick={() => setIsPriceChartModalOpen(true)}
            >
              <IndianRupee className="w-4 h-4 mr-1.5" />
              <span>Rate Chart</span>
            </Button>

            <Button
              variant="secondary"
              className="flex-1 min-w-[130px] py-2.5 cursor-pointer text-xs font-semibold"
              onClick={() => setIsCreditLimitModalOpen(true)}
            >
              <CreditCard className="w-4 h-4 mr-1.5" />
              <span>Credit Limit</span>
            </Button>

            <Button
              variant="secondary"
              className="flex-1 min-w-[110px] py-2.5 cursor-pointer text-xs font-semibold"
              onClick={() => onConfigCommission(company)}
            >
              <SlidersHorizontal className="w-4 h-4 mr-1.5" />
              <span>Payout Split</span>
            </Button>

            <Button
              variant="secondary"
              className="flex-1 min-w-[100px] py-2.5 cursor-pointer text-xs font-semibold"
              onClick={() => onEdit(company)}
            >
              <Pencil className="w-4 h-4 mr-1.5" />
              <span>Edit</span>
            </Button>

            <Button
              variant={isSuspended ? 'primary' : 'danger'}
              className="flex-1 min-w-[110px] py-2.5 cursor-pointer text-xs font-semibold"
              onClick={() => onToggleStatus(company, isSuspended ? 'ACTIVE' : 'SUSPENDED')}
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  <span>Reactivate</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 mr-1.5" />
                  <span>Suspend</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <ClientPriceChartModal
        isOpen={isPriceChartModalOpen}
        onClose={() => setIsPriceChartModalOpen(false)}
        company={company}
      />
      <CreditLimitModal
        isOpen={isCreditLimitModalOpen}
        onClose={() => setIsCreditLimitModalOpen(false)}
        company={company}
      />
    </div>
  )
}
