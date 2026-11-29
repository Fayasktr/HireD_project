import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, Calendar, X, SlidersHorizontal } from 'lucide-react'
import { Input } from '@/Components/Ui/Input'
import { Button } from '@/Components/Ui/Button'
import { RegionFilterDropdown } from '@/Components/Ui/RegionFilterDropdown'
import { DriversMetricsCards } from '../Components/DriversMetricsCards'
import { DriversTable } from '../Components/DriversTable'
import { DailyAvailabilityTable } from '../Components/DailyAvailabilityTable'
import { DriverDetailDrawer } from '../Components/DriverDetailDrawer'
import { DriverDirectoryFilterDrawer } from '../Components/DriverDirectoryFilterDrawer'
import { STATUS_OPTIONS, VEHICLE_OPTIONS } from '../Constants/FilterOptions'
import { useDrivers } from '../Hooks/UseDriverQueries'
import { useDebounce } from '@/Hooks/UseDebounce'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { DRIVERS } from '@/Lib/Constants'
import type { Driver, DriverDirectorySummary } from '../Types'

export const DriverDirectoryPage: React.FC = () => {
  const { role, isSuperAdmin } = usePermission()
  const isHR = !isSuperAdmin && role === 'HR'
  const showAvailabilityTab = !isHR

  const [search, setSearch] = useState<string>('')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const [mainTab, setMainTab] = useState<'FLEET' | 'AVAILABILITY'>('FLEET')
  const currentTab = isHR ? 'FLEET' : mainTab
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL')
  const [availabilityDate, setAvailabilityDate] = useState<string>('')
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([])
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false)

  const { data, isLoading, refetch } = useDrivers({
    search: debouncedSearch || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    vehicleType: vehicleFilter !== 'ALL' ? vehicleFilter : undefined,
    availableDate: availabilityDate || undefined,
    regions: isSuperAdmin && selectedRegionIds.length > 0 ? selectedRegionIds.join(',') : undefined,
  })

  const drivers = useMemo(() => data?.items || [], [data?.items])
  const activeDriver = drivers.find((d) => d.id === selectedDriver?.id) || selectedDriver
  const summary: DriverDirectorySummary = useMemo(() => {
    const s = data?.summary

    const totalDrivers =
      s?.totalDrivers ??
      s?.total ??
      data?.pagination?.total ??
      drivers.length

    const activeCount =
      s?.activeCount ??
      s?.active ??
      s?.activatedCount ??
      drivers.filter((d) => d.status === 'ACTIVE').length

    const suspendedCount =
      s?.suspendedCount ??
      s?.suspended ??
      drivers.filter((d) => d.status === 'SUSPENDED').length

    const inReviewCount =
      s?.inReviewCount ??
      s?.pendingReview ??
      s?.inReview ??
      drivers.filter((d) => d.status === 'PENDING_REVIEW' || d.status === 'PENDING_ONBOARDING').length

    return { totalDrivers, activeCount, suspendedCount, inReviewCount }
  }, [data?.summary, data?.pagination?.total, drivers])

  const handleSelectDriver = (driver: Driver) => {
    setSelectedDriver(driver)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedDriver(null)
  }

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (vehicleFilter !== 'ALL' ? 1 : 0) +
    (availabilityDate ? 1 : 0)

  const activeStatusLabel = STATUS_OPTIONS.find((s) => s.value === statusFilter)?.label
  const activeVehicleLabel = VEHICLE_OPTIONS.find((v) => v.value.toUpperCase() === vehicleFilter?.toUpperCase())?.label

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* KPI Metrics */}
      <DriversMetricsCards summary={summary} />

      {/* Top Main Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-1">
        <button
          type="button"
          onClick={() => setMainTab('FLEET')}
          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
            currentTab === 'FLEET'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text'
          }`}
        >
          Fleet Directory
        </button>
        {showAvailabilityTab && (
          <button
            type="button"
            onClick={() => setMainTab('AVAILABILITY')}
            className={`px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 ${
              currentTab === 'AVAILABILITY'
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-text'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Daily Availability & Leave Requests</span>
          </button>
        )}
      </div>

      {currentTab === 'FLEET' ? (
        /* Search Bar & Filter Drawer Trigger */
        <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 sm:gap-2.5 bg-surface p-2.5 sm:p-3 rounded-2xl border border-border shadow-2xs">
          {/* Search Box on the Left */}
          <div className="relative flex-1 min-w-0">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, name, plate..."
              leftIcon={<Search className="w-4 h-4 text-gray-400" />}
              rightElement={
                search ? (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="text-gray-400 hover:text-gray-600 p-0.5 rounded cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : undefined
              }
              className="text-xs"
            />
          </div>

          {/* Region Filter & Filter Drawer Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <RegionFilterDropdown
              selectedRegionIds={selectedRegionIds}
              onChange={setSelectedRegionIds}
              label="Filter by region"
              ariaLabel="Filter by region"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsFilterDrawerOpen(true)}
              className={`h-9 px-3 text-xs font-semibold flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-all rounded-xl ${activeFilterCount > 0
                  ? 'border-primary/50 text-primary bg-purple-50/50 hover:bg-purple-100/50'
                  : 'text-text hover:bg-page'
                }`}
              aria-label="Filter drivers"
              title="Open filters"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="text-[11px] font-semibold text-text-muted">Active Filters:</span>

            {statusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Status: {activeStatusLabel}</span>
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Remove status filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {vehicleFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Vehicle: {activeVehicleLabel}</span>
                <button
                  type="button"
                  onClick={() => setVehicleFilter('ALL')}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Remove vehicle filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {availabilityDate && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Date: {availabilityDate}</span>
                <button
                  type="button"
                  onClick={() => setAvailabilityDate('')}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Remove date filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL')
                setVehicleFilter('ALL')
                setAvailabilityDate('')
              }}
              className="text-xs text-text-muted hover:text-text underline cursor-pointer ml-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Availability Active Banner */}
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

          {/* Fleet Cards Table */}
          <DriversTable
            drivers={drivers}
            isLoading={isLoading}
            onSelectDriver={handleSelectDriver}
            selectedDate={availabilityDate}
            onClearDate={() => setAvailabilityDate('')}
          />
        </div>
      ) : (
        <DailyAvailabilityTable
          onSelectDriverId={(driverId) => {
            const found = drivers.find((d) => d.id === driverId)
            if (found) handleSelectDriver(found)
          }}
        />
      )}

      {/* Driver Directory Filter Drawer */}
      <DriverDirectoryFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={{
          status: statusFilter,
          vehicleType: vehicleFilter,
          availableDate: availabilityDate,
        }}
        onApply={(applied) => {
          setStatusFilter(applied.status)
          setVehicleFilter(applied.vehicleType)
          setAvailabilityDate(applied.availableDate)
        }}
        onReset={() => {
          setStatusFilter('ALL')
          setVehicleFilter('ALL')
          setAvailabilityDate('')
        }}
      />

      {/* 360 Detail Drawer */}
      <DriverDetailDrawer
        driver={activeDriver}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        detailsLink={activeDriver && (
          <Link to={`${DRIVERS}/${activeDriver.id}`} className="mt-2 inline-flex text-sm font-semibold text-primary hover:underline">
            Open full driver profile
          </Link>
        )}
        onSuccess={(updated) => {
          if (updated) setSelectedDriver(updated)
          refetch()
        }}
      />
    </div>
  )
}
