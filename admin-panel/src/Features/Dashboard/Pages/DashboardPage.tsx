import React, { useMemo, useState } from 'react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { normalizeRole } from '@/Features/Auth/Utils/Permissions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { DashboardCommandHeader } from '../Components/DashboardCommandHeader'
import { DashboardKpiCards } from '../Components/DashboardKpiCards'
import { AttentionRequiredSection } from '../Components/AttentionRequiredSection'
import { TodaysTripsTable } from '../Components/TodaysTripsTable'
import { DriverAvailabilityCard } from '../Components/DriverAvailabilityCard'
import { FinanceStatementsPreviewCard } from '../Components/FinanceStatementsPreviewCard'
import { RoleFocusPanels } from '../Components/RoleFocusPanels'
import {
  getTodayIstDateString,
  useDashboardAlerts,
  useDashboardDriverAvailability,
  useDashboardOverview,
  useDashboardTrips,
  useRefreshDashboard,
} from '../Hooks/useDashboardQueries'
import { STAFF_ROLES } from '@/Lib/Constants'
import {
  DASHBOARD_ALERT_CATEGORY,
  DASHBOARD_ALERT_TYPE,
  DASHBOARD_DEFAULT_PAGE_LIMIT,
} from '../Constants/DashboardConstants'
import type { DashboardTripsFilters } from '../Types'

export const DashboardPage: React.FC = () => {
  const admin = useAuthStore((state) => state.admin)
  const { can, canAny, isSuperAdmin, role } = usePermission()
  const refreshDashboard = useRefreshDashboard()

  const todayIst = useMemo(() => getTodayIstDateString(), [])
  const [selectedRegionId, setSelectedRegionId] = useState<string>('')
  const [tripFilters, setTripFilters] = useState<DashboardTripsFilters>({
    date: todayIst,
    entityType: '',
    category: '',
    status: '',
    includeCompleted: false,
    delayedOnly: false,
    discrepancyOnly: false,
    page: 1,
    limit: DASHBOARD_DEFAULT_PAGE_LIMIT,
  })

  const { data: regionsData } = useRegionsQuery(admin ? { isActive: true, limit: 100 } : undefined)

  const permittedRegions = useMemo(() => {
    const items = regionsData?.items ?? []
    if (isSuperAdmin || can('regions:all')) return items
    const assignedIds = admin?.regionIds ?? []
    if (assignedIds.length > 0) {
      return items.filter((r) => assignedIds.includes(r.id))
    }
    return []
  }, [regionsData?.items, isSuperAdmin, can, admin?.regionIds])

  const canSwitchRegion = isSuperAdmin || can('regions:all') || permittedRegions.length > 1
  const activeRegionId = selectedRegionId || undefined

  const canViewTrips = can('trips:view')
  const canViewAvailability = canAny(['drivers:view', 'drivers:availability'])
  const showFinanceStatements = !canViewTrips && can('invoices:view')
  const isAccountsRole = !isSuperAdmin && normalizeRole(admin?.role) === STAFF_ROLES.ACCOUNTS

  const effectiveTripFilters = useMemo<DashboardTripsFilters>(
    () => ({ ...tripFilters, regionId: activeRegionId }),
    [tripFilters, activeRegionId]
  )

  const overviewQuery = useDashboardOverview(activeRegionId, tripFilters.date)
  const alertsQuery = useDashboardAlerts(activeRegionId, tripFilters.date)
  const tripsQuery = useDashboardTrips(effectiveTripFilters, canViewTrips)
  const availabilityQuery = useDashboardDriverAvailability(
    activeRegionId,
    tripFilters.date,
    canViewAvailability
  )

  const isRefreshing =
    overviewQuery.isFetching ||
    alertsQuery.isFetching ||
    (canViewTrips && tripsQuery.isFetching) ||
    (canViewAvailability && availabilityQuery.isFetching)

  const canViewPrices = Boolean(overviewQuery.data?.canViewPrices)

  const filteredAlerts = useMemo(() => {
    const data = alertsQuery.data
    if (!data || !isAccountsRole) return data
    const items = data.items.filter(
      (item) =>
        (item.category === DASHBOARD_ALERT_CATEGORY.FINANCE ||
          item.category === DASHBOARD_ALERT_CATEGORY.GOVERNANCE) &&
        item.type !== DASHBOARD_ALERT_TYPE.OVERDUE_ESCALATIONS &&
        item.type !== DASHBOARD_ALERT_TYPE.PENDING_BACKDATED_REVIEWS
    )
    return {
      ...data,
      items,
      totalAlerts: items.reduce((sum, item) => sum + item.count, 0),
    }
  }, [alertsQuery.data, isAccountsRole])

  const handleFilterChange = (patch: Partial<DashboardTripsFilters>) => {
    setTripFilters((prev) => ({ ...prev, ...patch }))
  }

  return (
    <div className="space-y-5">
      <DashboardCommandHeader
        admin={admin}
        date={tripFilters.date}
        regions={permittedRegions}
        canSwitchRegion={canSwitchRegion}
        selectedRegionId={selectedRegionId}
        onRegionChange={(regionId) => {
          setSelectedRegionId(regionId)
          setTripFilters((prev) => ({ ...prev, page: 1 }))
        }}
        onRefresh={() => {
          void refreshDashboard()
        }}
        isRefreshing={isRefreshing}
      />

      <DashboardKpiCards
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
        isError={overviewQuery.isError}
        onRetry={() => {
          void overviewQuery.refetch()
        }}
      />

      <AttentionRequiredSection
        alerts={filteredAlerts}
        isLoading={alertsQuery.isLoading}
        isError={alertsQuery.isError}
        onRetry={() => {
          void alertsQuery.refetch()
        }}
      />

      {role === STAFF_ROLES.ADMIN && <RoleFocusPanels overview={overviewQuery.data} />}

      {canViewTrips && (
        <TodaysTripsTable
          data={tripsQuery.data}
          filters={effectiveTripFilters}
          canViewPrices={canViewPrices}
          isLoading={tripsQuery.isLoading}
          isError={tripsQuery.isError}
          onFilterChange={handleFilterChange}
          onRetry={() => {
            void tripsQuery.refetch()
          }}
        />
      )}

      {showFinanceStatements && (
        <FinanceStatementsPreviewCard canViewPrices={canViewPrices} />
      )}

      <div
        className={`grid grid-cols-1 ${
          role !== STAFF_ROLES.ADMIN && canViewAvailability && (overviewQuery.data?.summary.governance || overviewQuery.data?.summary.finance || overviewQuery.data?.summary.hr)
            ? 'xl:grid-cols-2'
            : ''
        } gap-5`}
      >
        {canViewAvailability && (
          <DriverAvailabilityCard
            data={availabilityQuery.data}
            isLoading={availabilityQuery.isLoading}
            isError={availabilityQuery.isError}
            onRetry={() => {
              void availabilityQuery.refetch()
            }}
          />
        )}

        {role !== STAFF_ROLES.ADMIN && <RoleFocusPanels overview={overviewQuery.data} />}
      </div>
    </div>
  )
}

export default DashboardPage
