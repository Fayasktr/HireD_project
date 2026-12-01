import { useState } from 'react'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import { ReportsHeader } from '../Components/ReportsHeader'
import { ReportsTabs } from '../Components/ReportsTabs'
import { FleetOverviewReportView } from '../Components/FleetOverviewReportView'
import { OrdersChannelsReportView } from '../Components/OrdersChannelsReportView'
import { BillingIssuesReportView } from '../Components/BillingIssuesReportView'
import { DriverDelaysReportView } from '../Components/DriverDelaysReportView'
import { ClientPerformanceReportView } from '../Components/ClientPerformanceReportView'
import { DriverPayoutsReportView } from '../Components/DriverPayoutsReportView'
import { DriverWorkActivityReportView } from '../Components/DriverWorkActivityReportView'
import { exportToCsv } from '../Utils/ExportCsv'
import {
  useTripsSummaryReport,
  useOrdersSummaryReport,
  useBillingIssuesReport,
  useDriverDelaysReport,
  useClientPerformanceReport,
  useDriverPayoutsReport,
  useDriverWorkActivityReport,
} from '../Hooks/UseReportQueries'
import type { ReportTab, BillingIssueType, DelaySeverity, PayoutStatusFilter } from '../Types'

export function ReportsPage() {
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const activeTab = (searchParams.get('tab') as ReportTab) || 'FLEET_OVERVIEW'
  const startDate = searchParams.get('from') || ''
  const endDate = searchParams.get('to') || ''

  const setActiveTab = (tab: ReportTab) => {
    updateParams((next) => {
      if (tab === 'FLEET_OVERVIEW') next.delete('tab')
      else next.set('tab', tab)
    })
  }

  // Sub-report filters
  const [billingIssueType, setBillingIssueType] = useState<BillingIssueType>('ALL')
  const [minVariance, setMinVariance] = useState<number | undefined>(undefined)
  const [delaySeverity, setDelaySeverity] = useState<DelaySeverity>('ALL')
  const [hasIncidentOnly, setHasIncidentOnly] = useState<boolean>(false)
  const [minOrders, setMinOrders] = useState<number | undefined>(undefined)
  const [payoutStatus, setPayoutStatus] = useState<PayoutStatusFilter>('ALL')
  const [vehicleFilter, setVehicleFilter] = useState<string>('')

  // Queries - only fetch the active tab's dataset to avoid redundant network calls
  const tripsSummaryQuery = useTripsSummaryReport(endDate || undefined, {
    enabled: activeTab === 'FLEET_OVERVIEW',
  })
  const ordersSummaryQuery = useOrdersSummaryReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    {
      enabled: activeTab === 'ORDERS_CHANNELS',
    }
  )
  const billingIssuesQuery = useBillingIssuesReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      issueType: billingIssueType,
      minVariance,
    },
    {
      enabled: activeTab === 'BILLING_ISSUES',
    }
  )
  const driverDelaysQuery = useDriverDelaysReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      severity: delaySeverity,
      hasIncident: hasIncidentOnly ? true : undefined,
    },
    {
      enabled: activeTab === 'DRIVER_DELAYS',
    }
  )
  const clientPerformanceQuery = useClientPerformanceReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      minOrders,
    },
    {
      enabled: activeTab === 'CLIENT_PERFORMANCE',
    }
  )
  const driverPayoutsQuery = useDriverPayoutsReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      payoutStatus,
    },
    {
      enabled: activeTab === 'DRIVER_PAYOUTS',
    }
  )
  const driverWorkActivityQuery = useDriverWorkActivityReport(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      vehicleType: vehicleFilter || undefined,
    },
    {
      enabled: activeTab === 'DRIVER_WORK',
    }
  )

  const handleRefresh = () => {
    switch (activeTab) {
      case 'FLEET_OVERVIEW':
        tripsSummaryQuery.refetch()
        break
      case 'ORDERS_CHANNELS':
        ordersSummaryQuery.refetch()
        break
      case 'BILLING_ISSUES':
        billingIssuesQuery.refetch()
        break
      case 'DRIVER_DELAYS':
        driverDelaysQuery.refetch()
        break
      case 'CLIENT_PERFORMANCE':
        clientPerformanceQuery.refetch()
        break
      case 'DRIVER_PAYOUTS':
        driverPayoutsQuery.refetch()
        break
      case 'DRIVER_WORK':
        driverWorkActivityQuery.refetch()
        break
    }
  }

  const handleExport = () => {
    switch (activeTab) {
      case 'FLEET_OVERVIEW':
        if (tripsSummaryQuery.data?.hourlyActivity) {
          exportToCsv('fleet_hourly_throughput', tripsSummaryQuery.data.hourlyActivity)
        }
        break
      case 'ORDERS_CHANNELS':
        if (ordersSummaryQuery.data?.channels) {
          exportToCsv('intake_channel_attribution', ordersSummaryQuery.data.channels)
        }
        break
      case 'BILLING_ISSUES':
        if (billingIssuesQuery.data?.items) {
          exportToCsv('billing_discrepancies_audit', billingIssuesQuery.data.items)
        }
        break
      case 'DRIVER_DELAYS':
        if (driverDelaysQuery.data?.items) {
          exportToCsv('driver_sla_delays', driverDelaysQuery.data.items)
        }
        break
      case 'CLIENT_PERFORMANCE':
        if (clientPerformanceQuery.data?.items) {
          exportToCsv('corporate_clients_volume', clientPerformanceQuery.data.items)
        }
        break
      case 'DRIVER_PAYOUTS':
        if (driverPayoutsQuery.data?.items) {
          exportToCsv('driver_payouts_ledger', driverPayoutsQuery.data.items)
        }
        break
      case 'DRIVER_WORK':
        if (driverWorkActivityQuery.data?.items) {
          exportToCsv('driver_staff_shift_work', driverWorkActivityQuery.data.items)
        }
        break
    }
  }

  const isCurrentLoading =
    (activeTab === 'FLEET_OVERVIEW' && tripsSummaryQuery.isLoading) ||
    (activeTab === 'ORDERS_CHANNELS' && ordersSummaryQuery.isLoading) ||
    (activeTab === 'BILLING_ISSUES' && billingIssuesQuery.isLoading) ||
    (activeTab === 'DRIVER_DELAYS' && driverDelaysQuery.isLoading) ||
    (activeTab === 'CLIENT_PERFORMANCE' && clientPerformanceQuery.isLoading) ||
    (activeTab === 'DRIVER_PAYOUTS' && driverPayoutsQuery.isLoading) ||
    (activeTab === 'DRIVER_WORK' && driverWorkActivityQuery.isLoading)

  const isCurrentError =
    (activeTab === 'FLEET_OVERVIEW' && tripsSummaryQuery.isError) ||
    (activeTab === 'ORDERS_CHANNELS' && ordersSummaryQuery.isError) ||
    (activeTab === 'BILLING_ISSUES' && billingIssuesQuery.isError) ||
    (activeTab === 'DRIVER_DELAYS' && driverDelaysQuery.isError) ||
    (activeTab === 'CLIENT_PERFORMANCE' && clientPerformanceQuery.isError) ||
    (activeTab === 'DRIVER_PAYOUTS' && driverPayoutsQuery.isError) ||
    (activeTab === 'DRIVER_WORK' && driverWorkActivityQuery.isError)

  return (
    <div className="space-y-6">
      {/* Header with Global Date Range Filter & Export */}
      <ReportsHeader
        startDate={startDate}
        endDate={endDate}
        onDateChange={(s, e) => {
          updateParams((next) => {
            if (s) next.set('from', s)
            else next.delete('from')
            if (e) next.set('to', e)
            else next.delete('to')
          })
        }}
        onRefresh={handleRefresh}
        onExport={handleExport}
        isRefreshing={isCurrentLoading}
      />

      {/* Tabs Navigation */}
      <ReportsTabs activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Report View Panel */}
      <div className="pt-2">
        {isCurrentError ? (
          <QueryErrorState
            title="Failed to load report"
            message="Could not fetch report data from the server. Please try again."
            onRetry={handleRefresh}
          />
        ) : (
          <>
        {activeTab === 'FLEET_OVERVIEW' && (
          <FleetOverviewReportView
            data={tripsSummaryQuery.data}
            isLoading={tripsSummaryQuery.isLoading}
          />
        )}

        {activeTab === 'ORDERS_CHANNELS' && (
          <OrdersChannelsReportView
            data={ordersSummaryQuery.data}
            isLoading={ordersSummaryQuery.isLoading}
          />
        )}

        {activeTab === 'BILLING_ISSUES' && (
          <BillingIssuesReportView
            data={billingIssuesQuery.data}
            isLoading={billingIssuesQuery.isLoading}
            selectedType={billingIssueType}
            onSelectType={setBillingIssueType}
            minVariance={minVariance}
            onMinVarianceChange={setMinVariance}
          />
        )}

        {activeTab === 'DRIVER_DELAYS' && (
          <DriverDelaysReportView
            data={driverDelaysQuery.data}
            isLoading={driverDelaysQuery.isLoading}
            selectedSeverity={delaySeverity}
            onSelectSeverity={setDelaySeverity}
            hasIncidentOnly={hasIncidentOnly}
            onToggleIncidentOnly={setHasIncidentOnly}
          />
        )}

        {activeTab === 'CLIENT_PERFORMANCE' && (
          <ClientPerformanceReportView
            data={clientPerformanceQuery.data}
            isLoading={clientPerformanceQuery.isLoading}
            minOrders={minOrders}
            onMinOrdersChange={setMinOrders}
          />
        )}

        {activeTab === 'DRIVER_PAYOUTS' && (
          <DriverPayoutsReportView
            data={driverPayoutsQuery.data}
            isLoading={driverPayoutsQuery.isLoading}
            selectedStatus={payoutStatus}
            onSelectStatus={setPayoutStatus}
          />
        )}

        {activeTab === 'DRIVER_WORK' && (
          <DriverWorkActivityReportView
            data={driverWorkActivityQuery.data}
            isLoading={driverWorkActivityQuery.isLoading}
            vehicleFilter={vehicleFilter}
            onVehicleFilterChange={setVehicleFilter}
          />
        )}
          </>
        )}
      </div>
    </div>
  )
}

