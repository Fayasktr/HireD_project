import React, { useState, useMemo } from 'react'
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { Input } from '@/Components/Ui/Input'
import { Button } from '@/Components/Ui/Button'
import { useDebounce } from '@/Hooks/UseDebounce'
import { DriverOnboardingTable } from '../Components/DriverOnboardingTable'
import { DriverOnboardingDrawer } from '../Components/DriverOnboardingDrawer'
import { DriverOnboardingMetricsCards } from '../Components/DriverOnboardingMetricsCards'
import {
  DriverOnboardingFilterDrawer,
  type DriverOnboardingFilterValues,
} from '../Components/DriverOnboardingFilterDrawer'
import {
  STATUS_FILTER_OPTIONS,
  ZONE_FILTER_OPTIONS,
} from '../Constants/FilterOptions'
import { useOnboardingApplications } from '../Hooks/UseDriverQueries'
import type { Driver } from '../Types'

export const DriverOnboardingPage: React.FC = () => {
  const [page, setPage] = useState<number>(1)

  const [search, setSearch] = useState<string>('')
  const debouncedSearch = useDebounce(search, 300)

  const [filterValues, setFilterValues] = useState<DriverOnboardingFilterValues>({
    status: 'ALL',
    zone: 'ALL',
    limit: 10,
  })
  const limit = filterValues.limit || 10
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false)

  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)

  // Reset page to 1 whenever debounced search or filters change
  const [prevQuery, setPrevQuery] = useState(() => `${debouncedSearch}:${JSON.stringify(filterValues)}`)
  const currentQuery = `${debouncedSearch}:${JSON.stringify(filterValues)}`
  if (prevQuery !== currentQuery) {
    setPrevQuery(currentQuery)
    setPage(1)
  }

  const { data, isLoading, refetch } = useOnboardingApplications({
    page,
    limit,
    search: debouncedSearch.trim() || undefined,
    status: filterValues.status !== 'ALL' ? filterValues.status : undefined,
    zone: filterValues.zone !== 'ALL' ? filterValues.zone : undefined,
  })

  // Client-side filtering ensures instant, 100% resilient search across code, name, phone, email & zone
  const applications = useMemo(() => {
    const rawApplications = data?.items || []
    return rawApplications.filter((driver) => {
      // 1. Search filter: driver code, name, phone number, or email
      if (debouncedSearch.trim()) {
        const query = debouncedSearch.trim().toLowerCase()
        const matchesCode = driver.driverCode?.toLowerCase().includes(query)
        const matchesName = driver.fullName?.toLowerCase().includes(query)
        const matchesPhone = driver.phone?.toLowerCase().includes(query)
        const matchesEmail = driver.email?.toLowerCase().includes(query)
        const matchesVehicle = driver.vehicleNumber?.toLowerCase().includes(query)
        if (!matchesCode && !matchesName && !matchesPhone && !matchesEmail && !matchesVehicle) {
          return false
        }
      }

      // 2. Status filter
      if (filterValues.status && filterValues.status !== 'ALL') {
        if (filterValues.status === 'CORRECTIONS') {
          const hasRejected = driver.documents?.some((doc) => doc.status === 'REJECTED')
          if (driver.status !== 'PENDING_ONBOARDING' && !hasRejected) {
            return false
          }
        } else if (driver.status !== filterValues.status) {
          return false
        }
      }

      // 3. Preferred Zone filter
      if (filterValues.zone && filterValues.zone !== 'ALL') {
        const zoneLower = filterValues.zone.toLowerCase()
        const district = (driver.district || '').toLowerCase()
        const locality = (driver.locality || '').toLowerCase()

        if (zoneLower === 'kochi') {
          const matches =
            district.includes('ernakulam') ||
            district.includes('kochi') ||
            locality.includes('kochi') ||
            locality.includes('kakkanad')
          if (!matches) return false
        } else if (zoneLower === 'trivandrum') {
          const matches =
            district.includes('trivandrum') ||
            district.includes('thiruvananthapuram') ||
            locality.includes('trivandrum')
          if (!matches) return false
        } else if (zoneLower === 'hyderabad') {
          const matches = district.includes('hyderabad') || locality.includes('hyderabad')
          if (!matches) return false
        } else {
          if (!district.includes(zoneLower) && !locality.includes(zoneLower)) {
            return false
          }
        }
      }

      return true
    })
  }, [data?.items, debouncedSearch, filterValues])

  // Pagination calculation
  const total = data?.pagination?.total ?? applications.length
  const totalPages = Math.max(1, data?.pagination?.totalPages ?? Math.ceil(total / limit))
  const startRecord = total > 0 ? (page - 1) * limit + 1 : 0
  const endRecord = Math.min(page * limit, total)

  // Ensure current page does not exceed totalPages
  if (page > totalPages) {
    setPage(totalPages)
  }

  // Paginate records for current page display
  const paginatedApplications = useMemo(() => {
    if (applications.length > limit) {
      const start = (page - 1) * limit
      return applications.slice(start, start + limit)
    }
    return applications
  }, [applications, page, limit])

  const activeDriver = paginatedApplications.find((d) => d.id === selectedDriver?.id) || selectedDriver

  const handleSelectDriver = (driver: Driver) => {
    setSelectedDriver(driver)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedDriver(null)
  }

  const activeFilterCount =
    (filterValues.status !== 'ALL' ? 1 : 0) +
    (filterValues.zone !== 'ALL' ? 1 : 0) +
    (filterValues.limit && filterValues.limit !== 10 ? 1 : 0)

  const activeStatusLabel = STATUS_FILTER_OPTIONS.find(
    (opt) => opt.value === filterValues.status
  )?.label
  const activeZoneLabel = ZONE_FILTER_OPTIONS.find((opt) => opt.value === filterValues.zone)?.label

  return (
    <div className="space-y-6">
      {/* KPI Metrics Cards */}
      <DriverOnboardingMetricsCards summary={data?.summary} />

      {/* Search Bar on Left, Filter Button on Right */}
      <div className="space-y-3">
        <div className="flex flex-row items-center justify-between gap-2 sm:gap-2.5 bg-surface p-2.5 sm:p-3 rounded-2xl border border-border shadow-2xs">
          {/* Search Bar on the Left - fills available width up to filter button */}
          <div className="relative flex-1 min-w-0">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code, name, phone, plate, or email..."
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

          {/* Filter Trigger Button on the Right */}
          <div className="flex items-center shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsFilterDrawerOpen(true)}
              className={`text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                activeFilterCount > 0
                  ? 'border-primary/50 text-primary bg-purple-50/50 hover:bg-purple-100/50'
                  : 'text-text hover:bg-page'
              }`}
              aria-label="Filter applications"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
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
            {filterValues.status !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Status: {activeStatusLabel}</span>
                <button
                  type="button"
                  onClick={() => setFilterValues((prev) => ({ ...prev, status: 'ALL' }))}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Remove status filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {filterValues.zone !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Zone: {activeZoneLabel}</span>
                <button
                  type="button"
                  onClick={() => setFilterValues((prev) => ({ ...prev, zone: 'ALL' }))}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Remove zone filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {filterValues.limit && filterValues.limit !== 10 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-primary border border-purple-200">
                <span>Per Page: {filterValues.limit}</span>
                <button
                  type="button"
                  onClick={() => setFilterValues((prev) => ({ ...prev, limit: 10 }))}
                  className="hover:text-primary-dark ml-0.5 cursor-pointer"
                  aria-label="Reset per page limit"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => setFilterValues({ status: 'ALL', zone: 'ALL', limit: 10 })}
              className="text-[11px] font-semibold text-text-muted hover:text-primary cursor-pointer ml-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Applications Cards */}
        <DriverOnboardingTable
          drivers={paginatedApplications}
          isLoading={isLoading}
          onSelectDriver={handleSelectDriver}
        />

        {/* Pagination Bar */}
        {total > 0 && (
          <div
            data-testid="onboarding-pagination"
            className="bg-surface rounded-2xl border border-border p-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted shadow-2xs mt-4"
          >
            {/* Showing Info */}
            <div>
              Showing <span className="font-semibold text-text">{startRecord}</span> to{' '}
              <span className="font-semibold text-text">{endRecord}</span> of{' '}
              <span className="font-semibold text-text">{total}</span> applicants
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer text-xs"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => {
                    if (totalPages <= 7) return true
                    return p === 1 || p === totalPages || Math.abs(p - page) <= 1
                  })
                  .map((p, idx, arr) => {
                    const prevPage = arr[idx - 1]
                    const showEllipsis = prevPage && p - prevPage > 1

                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && <span className="px-1 text-slate-400">…</span>}
                        <button
                          type="button"
                          onClick={() => setPage(p)}
                          className={`w-8 h-8 rounded-xl text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                            p === page
                              ? 'bg-primary text-white shadow-xs'
                              : 'text-text-muted hover:bg-page hover:text-text'
                          }`}
                          aria-label={`Page ${p}`}
                          aria-current={p === page ? 'page' : undefined}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    )
                  })}
              </div>

              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer text-xs"
                aria-label="Next page"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Drawer */}
      <DriverOnboardingFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filterValues}
        onApply={(newFilters) => setFilterValues(newFilters)}
        onReset={() => setFilterValues({ status: 'ALL', zone: 'ALL', limit: 10 })}
      />

      {/* Review Drawer */}
      <DriverOnboardingDrawer
        driver={activeDriver}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onSuccess={() => refetch()}
      />
    </div>
  )
}
