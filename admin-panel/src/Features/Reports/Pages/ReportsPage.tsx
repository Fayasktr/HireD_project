import { useState, useMemo } from 'react'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { ReportsHeader } from '../Components/ReportsHeader'
import { ReportsTabs } from '../Components/ReportsTabs'
import { RevenueOverviewReportView } from '../Components/RevenueOverviewReportView'
import { ClientPerformanceReportView } from '../Components/ClientPerformanceReportView'
import { DriverPayoutsReportView } from '../Components/DriverPayoutsReportView'
import { BillingIssuesReportView } from '../Components/BillingIssuesReportView'
import { exportToCsv } from '../Utils/ExportCsv'
import {
  useRevenueSummaryReport,
  useClientPerformanceReport,
  useDriverPayoutsReport,
  useBillingIssuesReport,
} from '../Hooks/UseReportQueries'
import type { ReportTab, BillingIssueType, PayoutStatusFilter, DriverTypeFilter } from '../Types'

const REPORT_PAGE_LIMIT = 20

export function ReportsPage() {
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const { role, isSuperAdmin } = usePermission()
  const { canViewPrices } = usePriceVisibility()

  const allowedTabs = useMemo<ReportTab[]>(() => {
    if (isSuperAdmin || role === 'ADMIN' || role === 'ACCOUNTS' || role === 'LEAD_HEAD') {
      return ['REVENUE_OVERVIEW', 'CLIENT_PERFORMANCE', 'DRIVER_PAYOUTS', 'BILLING_ISSUES']
    }
    return []
  }, [isSuperAdmin, role])

  const tabParam = searchParams.get('tab') as ReportTab | null
  const activeTab: ReportTab | undefined =
    tabParam && allowedTabs.includes(tabParam) ? tabParam : allowedTabs[0]

  const startDate = searchParams.get('from') || ''
  const endDate = searchParams.get('to') || ''
  const regionId = searchParams.get('region') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const setPage = (nextPage: number | ((p: number) => number)) => {
    const resolved = typeof nextPage === 'function' ? nextPage(page) : nextPage
    updateParams((next) => {
      if (resolved <= 1) next.delete('page')
      else next.set('page', String(resolved))
    })
  }

  // Sub-report filters
  const [minOrders, setMinOrders] = useState<number | undefined>(undefined)
  const [payoutStatus, setPayoutStatus] = useState<PayoutStatusFilter>('ALL')
  const [driverType, setDriverType] = useState<DriverTypeFilter>('ALL')
  const [billingIssueType, setBillingIssueType] = useState<BillingIssueType>('ALL')
  const [minVariance, setMinVariance] = useState<number | undefined>(undefined)

  const handleSelectTab = (tab: ReportTab) => {
    updateParams((next) => {
      if (tab === allowedTabs[0]) next.delete('tab')
      else next.set('tab', tab)
      next.delete('page')
    })
  }

  // Queries — fetch only the active tab's dataset
  const revenueSummaryQuery = useRevenueSummaryReport(
    startDate || endDate || regionId
      ? {
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          regionId: regionId || undefined,
        }
      : undefined,
    { enabled: activeTab === 'REVENUE_OVERVIEW' }
  )

  const clientPerformanceQuery = useClientPerformanceReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      regionId: regionId || undefined,
      minOrders,
      page,
      limit: REPORT_PAGE_LIMIT,
    },
    { enabled: activeTab === 'CLIENT_PERFORMANCE' }
  )

  const driverPayoutsQuery = useDriverPayoutsReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      regionId: regionId || undefined,
      payoutStatus,
      driverType,
      page,
      limit: REPORT_PAGE_LIMIT,
    },
    { enabled: activeTab === 'DRIVER_PAYOUTS' }
  )

  const billingIssuesQuery = useBillingIssuesReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      regionId: regionId || undefined,
      issueType: billingIssueType,
      minVariance,
      page,
      limit: REPORT_PAGE_LIMIT,
    },
    { enabled: activeTab === 'BILLING_ISSUES' }
  )

  const handleRefresh = () => {
    switch (activeTab) {
      case 'REVENUE_OVERVIEW':
        revenueSummaryQuery.refetch()
        break
      case 'CLIENT_PERFORMANCE':
        clientPerformanceQuery.refetch()
        break
      case 'DRIVER_PAYOUTS':
        driverPayoutsQuery.refetch()
        break
      case 'BILLING_ISSUES':
        billingIssuesQuery.refetch()
        break
    }
  }

  const handleExport = () => {
    switch (activeTab) {
      case 'REVENUE_OVERVIEW':
        if (revenueSummaryQuery.data?.trend) {
          exportToCsv('revenue_daily_trend', revenueSummaryQuery.data.trend, [
            { key: 'date', label: 'Date (IST)' },
            { key: 'tripsCount', label: 'Billed Trips' },
            { key: 'grossRevenue', label: 'Gross Revenue' },
            { key: 'driverPayouts', label: 'Driver Payouts' },
            { key: 'expenses', label: 'Approved Expenses' },
            { key: 'netMargin', label: 'Net Margin' },
          ])
        }
        break
      case 'CLIENT_PERFORMANCE':
        if (clientPerformanceQuery.data?.items) {
          exportToCsv('corporate_clients_revenue', clientPerformanceQuery.data.items, [
            { key: 'companyName', label: 'Company' },
            { key: 'totalOrders', label: 'Total Orders' },
            { key: 'completedOrders', label: 'Completed' },
            { key: 'cancelledOrders', label: 'Cancelled' },
            { key: 'completionRate', label: 'Completion Rate (%)' },
            ...(canViewPrices
              ? ([
                  { key: 'totalSpend', label: 'Total Spend' },
                  { key: 'averageOrderValue', label: 'Average Order Value' },
                ] as const)
              : []),
          ])
        }
        break
      case 'DRIVER_PAYOUTS':
        if (driverPayoutsQuery.data?.items) {
          exportToCsv('driver_payouts_ledger', driverPayoutsQuery.data.items, [
            { key: 'driverCode', label: 'Driver Code' },
            { key: 'driverName', label: 'Driver' },
            { key: 'driverType', label: 'Driver Model' },
            { key: 'tripsCompleted', label: 'Trips Completed' },
            { key: 'grossTripEarnings', label: 'Gross Earnings' },
            { key: 'expensesReimbursed', label: 'Approved Expenses' },
            { key: 'netPayable', label: 'Net Payable' },
            { key: 'paidAmount', label: 'Paid Amount' },
            { key: 'pendingBalance', label: 'Pending Amount' },
          ])
        }
        break
      case 'BILLING_ISSUES':
        if (billingIssuesQuery.data?.items) {
          exportToCsv('billing_discrepancies_audit', billingIssuesQuery.data.items, [
            { key: 'tripCode', label: 'Trip Code' },
            { key: 'orderCode', label: 'Order Code' },
            { key: 'companyName', label: 'Company' },
            { key: 'driverName', label: 'Driver' },
            { key: 'issueType', label: 'Issue Type' },
            { key: 'recordedAmount', label: 'Recorded Fare' },
            { key: 'expectedAmount', label: 'Expected Fare' },
            { key: 'varianceAmount', label: 'Variance' },
            { key: 'description', label: 'Description' },
          ])
        }
        break
    }
  }

  if (allowedTabs.length === 0 || !activeTab) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center bg-surface rounded-2xl border border-border p-8">
        <Lock className="w-8 h-8 text-text-muted mb-3" />
        <h2 className="text-base font-bold text-text">Financial Reports Restricted</h2>
        <p className="text-xs text-text-muted mt-1 max-w-md">
          Revenue, margin, payout, and billing audit reports are restricted to Super Admin, Admin, Accounts, and Lead Head roles.
        </p>
      </div>
    )
  }

  const activePagination =
    activeTab === 'CLIENT_PERFORMANCE'
      ? clientPerformanceQuery.data?.pagination
      : activeTab === 'DRIVER_PAYOUTS'
        ? driverPayoutsQuery.data?.pagination
        : activeTab === 'BILLING_ISSUES'
          ? billingIssuesQuery.data?.pagination
          : undefined

  const isCurrentLoading =
    (activeTab === 'REVENUE_OVERVIEW' && revenueSummaryQuery.isLoading) ||
    (activeTab === 'CLIENT_PERFORMANCE' && clientPerformanceQuery.isLoading) ||
    (activeTab === 'DRIVER_PAYOUTS' && driverPayoutsQuery.isLoading) ||
    (activeTab === 'BILLING_ISSUES' && billingIssuesQuery.isLoading)

  const isCurrentError =
    (activeTab === 'REVENUE_OVERVIEW' && revenueSummaryQuery.isError) ||
    (activeTab === 'CLIENT_PERFORMANCE' && clientPerformanceQuery.isError) ||
    (activeTab === 'DRIVER_PAYOUTS' && driverPayoutsQuery.isError) ||
    (activeTab === 'BILLING_ISSUES' && billingIssuesQuery.isError)

  return (
    <div className="space-y-6">
      <ReportsHeader
        startDate={startDate}
        endDate={endDate}
        regionId={regionId}
        onDateChange={(s, e) => {
          updateParams((next) => {
            if (s) next.set('from', s)
            else next.delete('from')
            if (e) next.set('to', e)
            else next.delete('to')
            next.delete('page')
          })
        }}
        onRegionChange={(r) => {
          updateParams((next) => {
            if (r) next.set('region', r)
            else next.delete('region')
            next.delete('page')
          })
        }}
        onRefresh={handleRefresh}
        onExport={handleExport}
        isRefreshing={isCurrentLoading}
      />

      <ReportsTabs
        activeTab={activeTab}
        allowedTabs={allowedTabs}
        onSelectTab={handleSelectTab}
      />

      <div className="pt-2">
        {isCurrentError ? (
          <QueryErrorState
            title="Failed to load report"
            message="Could not fetch report data from the server. Please try again."
            onRetry={handleRefresh}
          />
        ) : (
          <>
        {activeTab === 'REVENUE_OVERVIEW' && (
          <RevenueOverviewReportView
            data={revenueSummaryQuery.data}
            isLoading={revenueSummaryQuery.isLoading}
            canViewPrices={canViewPrices}
          />
        )}

        {activeTab === 'CLIENT_PERFORMANCE' && (
          <ClientPerformanceReportView
            data={clientPerformanceQuery.data}
            isLoading={clientPerformanceQuery.isLoading}
            minOrders={minOrders}
            onMinOrdersChange={(val) => {
              setMinOrders(val)
              setPage(1)
            }}
            canViewPrices={canViewPrices}
          />
        )}

        {activeTab === 'DRIVER_PAYOUTS' && (
          <DriverPayoutsReportView
            data={driverPayoutsQuery.data}
            isLoading={driverPayoutsQuery.isLoading}
            selectedStatus={payoutStatus}
            onSelectStatus={(status) => {
              setPayoutStatus(status)
              setPage(1)
            }}
            selectedDriverType={driverType}
            onSelectDriverType={(dt) => {
              setDriverType(dt)
              setPage(1)
            }}
            startDate={startDate || undefined}
            endDate={endDate || undefined}
            regionId={regionId || undefined}
          />
        )}

        {activeTab === 'BILLING_ISSUES' && (
          <BillingIssuesReportView
            data={billingIssuesQuery.data}
            isLoading={billingIssuesQuery.isLoading}
            selectedType={billingIssueType}
            onSelectType={(type) => {
              setBillingIssueType(type)
              setPage(1)
            }}
            minVariance={minVariance}
            onMinVarianceChange={(val) => {
              setMinVariance(val)
              setPage(1)
            }}
          />
        )}
        {activePagination && activePagination.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between px-4 py-3 rounded-2xl border border-border bg-surface text-xs">
            <span className="text-text-muted font-medium">
              Page <strong className="text-text">{activePagination.page}</strong> of{' '}
              <strong className="text-text">{activePagination.totalPages}</strong> ({activePagination.total} records)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border bg-surface text-text font-semibold hover:bg-page disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={page >= activePagination.totalPages}
                onClick={() => setPage((p) => Math.min(activePagination.totalPages, p + 1))}
                aria-label="Next page"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border bg-surface text-text font-semibold hover:bg-page disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  )
}
