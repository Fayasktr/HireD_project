import React, { useState } from 'react'
import { Search, Calendar, X } from 'lucide-react'
import { Input } from '@/Components/Ui/Input'
import { DriversMetricsCards } from '../Components/DriversMetricsCards'
import { DriversTable } from '../Components/DriversTable'
import { DriverDetailDrawer } from '../Components/DriverDetailDrawer'
import { useDrivers } from '../Hooks/UseDriverQueries'
import type { Driver, DriverDirectorySummary } from '../Types'

export const DriverDirectoryPage: React.FC = () => {
  const [search, setSearch] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL')
  const [availabilityDate, setAvailabilityDate] = useState<string>('')
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)

  const { data, isLoading, refetch } = useDrivers({
    search: search.trim() || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    vehicleType: vehicleFilter !== 'ALL' ? vehicleFilter : undefined,
    availableDate: availabilityDate || undefined,
  })

  const drivers = data?.items || []
  const activeDriver = drivers.find((d) => d.id === selectedDriver?.id) || selectedDriver
  const rawSummary = data?.summary as Record<string, unknown> | undefined
  const summary: DriverDirectorySummary = {
    totalDrivers:
      typeof data?.summary?.totalDrivers === 'number'
        ? data.summary.totalDrivers
        : typeof rawSummary?.total === 'number'
        ? (rawSummary.total as number)
        : typeof data?.pagination?.total === 'number'
        ? data.pagination.total
        : drivers.length,
    activeCount:
      typeof data?.summary?.activeCount === 'number'
        ? data.summary.activeCount
        : typeof rawSummary?.active === 'number'
        ? (rawSummary.active as number)
        : typeof rawSummary?.activatedCount === 'number'
        ? (rawSummary.activatedCount as number)
        : drivers.filter((d) => d.status === 'ACTIVE').length,
    suspendedCount:
      typeof data?.summary?.suspendedCount === 'number'
        ? data.summary.suspendedCount
        : typeof rawSummary?.suspended === 'number'
        ? (rawSummary.suspended as number)
        : drivers.filter((d) => d.status === 'SUSPENDED').length,
    inReviewCount:
      typeof data?.summary?.inReviewCount === 'number'
        ? data.summary.inReviewCount
        : typeof rawSummary?.pendingReview === 'number'
        ? (rawSummary.pendingReview as number)
        : typeof rawSummary?.inReview === 'number'
        ? (rawSummary.inReview as number)
        : drivers.filter((d) => d.status === 'PENDING_REVIEW' || d.status === 'PENDING_ONBOARDING').length,
  }

  const handleSelectDriver = (driver: Driver) => {
    setSelectedDriver(driver)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedDriver(null)
  }

  const tabs = [
    { id: 'ALL', label: 'All Fleet' },
    { id: 'ACTIVE', label: 'Active Drivers' },
    { id: 'SUSPENDED', label: 'Suspended' },
  ]

  const vehicleOptions = [
    { value: 'ALL', label: 'All Vehicle Types' },
    { value: 'SUV_XL', label: 'SUV / XL' },
    { value: 'SEDAN', label: 'Sedan' },
    { value: 'HATCHBACK', label: 'Hatchback' },
    { value: 'VAN', label: 'Van / Traveller' },
    { value: 'LUXURY', label: 'Luxury' },
  ]

  return (
    <div className="space-y-6">
      {/* KPI Metrics */}
      <DriversMetricsCards summary={summary} />

      {/* Filter Controls & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-surface p-3.5 rounded-2xl border border-border shadow-2xs">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {tabs.map((tab) => {
              const isSelected = statusFilter === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-text-muted hover:text-text hover:bg-page'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
            {/* Availability Date Selector */}
            <div className="relative w-full sm:w-auto flex items-center">
              <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={availabilityDate}
                onChange={(e) => setAvailabilityDate(e.target.value)}
                aria-label="Filter by available date"
                title="Select date to see available drivers"
                className="w-full sm:w-44 bg-surface border border-border rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
              />
              {availabilityDate && (
                <button
                  type="button"
                  onClick={() => setAvailabilityDate('')}
                  title="Clear date filter"
                  aria-label="Clear date filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md hover:bg-page text-text-muted hover:text-text cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Vehicle Type Dropdown */}
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full sm:w-44 bg-surface border border-border rounded-xl px-3 py-2 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
            >
              {vehicleOptions.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>

            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, name, plate..."
                className="pl-10 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Availability Active Indicator */}
        {availabilityDate && (
          <div
            data-testid="availability-date-banner"
            className="flex items-center justify-between px-4 py-2.5 bg-purple-50/80 border border-purple-200/90 rounded-xl text-xs text-primary animate-in fade-in duration-150"
          >
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary shrink-0" />
              <span>
                Showing drivers available for dispatch on{' '}
                <strong className="font-mono font-bold">{availabilityDate}</strong>
                {' '}(drivers off-duty, already assigned to trips, or suspended are excluded)
              </span>
            </div>
            <button
              onClick={() => setAvailabilityDate('')}
              className="text-xs font-bold text-primary hover:text-purple-900 underline flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Reset date
            </button>
          </div>
        )}

        {/* Fleet Cards */}
        <DriversTable
          drivers={drivers}
          isLoading={isLoading}
          onSelectDriver={handleSelectDriver}
          selectedDate={availabilityDate}
          onClearDate={() => setAvailabilityDate('')}
        />
      </div>

      {/* 360 Detail Drawer */}
      <DriverDetailDrawer
        driver={activeDriver}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onSuccess={(updated) => {
          if (updated) setSelectedDriver(updated)
          refetch()
        }}
      />
    </div>
  )
}
