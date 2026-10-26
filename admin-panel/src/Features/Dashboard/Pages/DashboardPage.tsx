import React from 'react'
import { DashboardHeader } from '../Components/DashboardHeader'
import { DashboardStatCards } from '../Components/DashboardStatCards'
import { OrdersTrendChart } from '../Components/OrdersTrendChart'
import { DashboardRecentOrders } from '../Components/DashboardRecentOrders'
import { DashboardTopCompanies } from '../Components/DashboardTopCompanies'
import { useDashboardData } from '../Hooks/useDashboardData'

export const DashboardPage: React.FC = () => {
  const {
    filters,
    stats,
    chartPoints,
    chartSummary,
    recentOrders,
    topCompanies,
    isLoading,
    setFilterType,
    setSelectedDate,
    setSelectedMonth,
    setCustomRange,
    refetchAll,
  } = useDashboardData()

  const filterLabel =
    filters.filterType === 'day'
      ? `Day: ${filters.selectedDate}`
      : filters.filterType === 'month'
      ? `Month: ${filters.selectedMonth}`
      : `Range: ${filters.startDate} → ${filters.endDate}`

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* 1. Header with Day / Month / Custom Range Filter Controls */}
      <DashboardHeader
        filters={filters}
        onFilterTypeChange={setFilterType}
        onDateChange={setSelectedDate}
        onMonthChange={setSelectedMonth}
        onCustomRangeChange={setCustomRange}
        onRefresh={refetchAll}
        isRefreshing={isLoading}
      />

      {/* 2. Primary Stat Cards: No. of Orders, Total Revenue, Total Companies, Active Drivers */}
      <DashboardStatCards stats={stats} isLoading={isLoading} />

      {/* 3. Interactive Orders Graph Visualizing Orders Volume over Time */}
      <OrdersTrendChart
        points={chartPoints}
        summary={chartSummary}
        filterLabel={filterLabel}
      />

      {/* 4. Bottom Auxiliary Feeds: Recent Orders & Corporate Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DashboardRecentOrders orders={recentOrders} />
        <DashboardTopCompanies companies={topCompanies} />
      </div>
    </div>
  )
}

export default DashboardPage
