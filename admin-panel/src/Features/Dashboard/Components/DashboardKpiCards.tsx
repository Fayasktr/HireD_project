import React from 'react'
import { Link } from 'react-router-dom'
import {
  Inbox,
  Truck,
  AlertTriangle,
  Users,
  UserPlus,
  FileCheck2,
  CalendarClock,
  FileText,
  ShieldAlert,
  Wallet,
  Receipt,
  ArrowUpRight,
} from 'lucide-react'
import { ORDERS, TRIPS, DRIVERS, DRIVER_ONBOARDING, INVOICES, PAYROLL, COMPANIES, STAFF_ROLES } from '@/Lib/Constants'
import type { DashboardOverviewResponse } from '../Types'

interface KpiCardItem {
  id: string
  label: string
  value: string | number
  context: string
  route: string
  icon: React.ComponentType<{ className?: string }>
  tone: 'neutral' | 'primary' | 'danger' | 'warning' | 'success'
}

interface DashboardKpiCardsProps {
  overview?: DashboardOverviewResponse
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function buildCards(overview: DashboardOverviewResponse): KpiCardItem[] {
  const { role, summary } = overview

  if (role === STAFF_ROLES.HR && summary.hr) {
    return [
      {
        id: 'hr-leads',
        label: 'Driver Leads',
        value: summary.hr.driverLeads,
        context: `${summary.hr.underReviewLeads} under review`,
        route: DRIVER_ONBOARDING,
        icon: UserPlus,
        tone: 'primary',
      },
      {
        id: 'hr-docs',
        label: 'Pending Document Verification',
        value: summary.hr.pendingDocVerification,
        context: 'Waiting for ID check',
        route: DRIVER_ONBOARDING,
        icon: FileCheck2,
        tone: summary.hr.pendingDocVerification > 0 ? 'warning' : 'neutral',
      },
      {
        id: 'hr-available',
        label: 'Available Drivers',
        value: summary.hr.availableDrivers,
        context: 'Ready today',
        route: DRIVERS,
        icon: Users,
        tone: 'success',
      },
      {
        id: 'hr-leaves',
        label: 'Pending Leave Requests',
        value: summary.hr.pendingLeaveRequests,
        context: 'Waiting for approval',
        route: DRIVERS,
        icon: CalendarClock,
        tone: summary.hr.pendingLeaveRequests > 0 ? 'warning' : 'neutral',
      },
    ]
  }

  if (role === STAFF_ROLES.ACCOUNTS && summary.finance) {
    const creditIssues = summary.finance.creditExceededCompanies + summary.finance.creditWarningCompanies
    return [
      {
        id: 'acc-statements',
        label: 'Pending Statements',
        value: summary.finance.pendingStatements,
        context: 'Waiting for review',
        route: INVOICES,
        icon: FileText,
        tone: summary.finance.pendingStatements > 0 ? 'warning' : 'neutral',
      },
      {
        id: 'acc-payouts-held',
        label: 'Payouts Held for Review',
        value: summary.finance.payoutsHeldCount,
        context: 'Held for review',
        route: PAYROLL,
        icon: ShieldAlert,
        tone: summary.finance.payoutsHeldCount > 0 ? 'danger' : 'neutral',
      },
      {
        id: 'acc-credit-exposure',
        label: 'Total Credit Exposure',
        value: formatInr(summary.finance.totalCreditExposure),
        context:
          creditIssues > 0
            ? `${summary.finance.creditExceededCompanies} exceeded, ${summary.finance.creditWarningCompanies} near limit`
            : 'All companies within limit',
        route: COMPANIES,
        icon: Wallet,
        tone: summary.finance.creditExceededCompanies > 0 ? 'danger' : creditIssues > 0 ? 'warning' : 'success',
      },
      {
        id: 'acc-unbilled-b2c',
        label: 'Unbilled B2C Trips',
        value: summary.finance.unbilledB2cTrips,
        context: 'Ready to bill',
        route: INVOICES,
        icon: Receipt,
        tone: summary.finance.unbilledB2cTrips > 0 ? 'primary' : 'neutral',
      },
    ]
  }

  const ops = summary.operations
  if (!ops) return []

  return [
    {
      id: 'todays-orders',
      label: "Today's Orders",
      value: ops.todaysOrders,
      context:
        ops.pendingOrders > 0
          ? `${ops.pendingOrders} waiting to accept`
          : 'All orders checked',
      route: ORDERS,
      icon: Inbox,
      tone: 'primary',
    },
    {
      id: 'active-trips',
      label: 'Active Trips',
      value: ops.activeTrips,
      context: `${ops.completedTripsToday} completed today`,
      route: TRIPS,
      icon: Truck,
      tone: 'neutral',
    },
    {
      id: 'delayed-trips',
      label: 'Delayed Trips',
      value: ops.delayedTrips,
      context: ops.delayedTrips > 0 ? 'Running late' : 'All trips on time',
      route: overview.regionScope?.activeRegionId
        ? `${TRIPS}?delayed=true&regionId=${overview.regionScope.activeRegionId}`
        : `${TRIPS}?delayed=true`,
      icon: AlertTriangle,
      tone: ops.delayedTrips > 0 ? 'danger' : 'success',
    },
    {
      id: 'available-drivers',
      label: 'Available Drivers',
      value: ops.availableDrivers,
      context: 'Ready today',
      route: DRIVERS,
      icon: Users,
      tone: 'success',
    },
  ]
}

const TONE_ICON_STYLES: Record<KpiCardItem['tone'], string> = {
  neutral: 'bg-slate-100 text-slate-700',
  primary: 'bg-[#F3E8FA] text-[#6F2794]',
  danger: 'bg-red-50 text-red-700',
  warning: 'bg-amber-50 text-amber-700',
  success: 'bg-emerald-50 text-emerald-700',
}

export const DashboardKpiCards: React.FC<DashboardKpiCardsProps> = ({
  overview,
  isLoading,
  isError,
  onRetry,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-3 sm:gap-4" aria-busy="true">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-2xl p-4 space-y-3 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-8 bg-slate-200 rounded-xl" />
            </div>
            <div className="h-7 w-16 bg-slate-200 rounded" />
            <div className="h-3 w-36 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    )
  }

  if (isError || !overview) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-red-900">Unable to load operational metrics</p>
          <p className="text-xs text-red-700 mt-0.5">
            Verify your connection or retry fetching dashboard overview data.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer shrink-0"
        >
          Retry
        </button>
      </div>
    )
  }

  const cards = buildCards(overview)

  return (
    <div className="bg-border border border-border rounded-xl shadow-(--shadow-card) overflow-hidden grid grid-cols-2 min-[527px]:grid-cols-4 gap-px">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <Link
            key={card.id}
            to={card.route}
            data-testid={`kpi-card-${card.id}`}
            className="group bg-surface hover:bg-[#FAF9FC] p-3.5 sm:p-5 transition-colors flex flex-col justify-between gap-2.5 sm:gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-text-muted">{card.label}</span>
              <span className={`p-1.5 rounded-lg shrink-0 ${TONE_ICON_STYLES[card.tone]}`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-[30px] font-semibold text-text tracking-[-0.03em] leading-none tabular-nums">
              {card.value}
            </p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-text-muted truncate">{card.context}</p>
              <ArrowUpRight className="w-3.5 h-3.5 text-text-muted/0 group-hover:text-primary shrink-0 transition-colors" />
            </div>
          </Link>
        )
      })}
    </div>
  )
}
