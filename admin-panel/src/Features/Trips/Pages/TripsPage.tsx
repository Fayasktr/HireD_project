import React, { useState, useMemo, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { Plus, Search, Package, ShieldAlert, History, SlidersHorizontal, ListChecks, MoreHorizontal, X } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { DropdownMenu, type DropdownMenuItem } from '@/Components/Ui/Dropdown'
import { Input } from '@/Components/Ui/Input'
import { RegionFilterDropdown } from '@/Components/Ui/RegionFilterDropdown'
import { TripsMetricsCards } from '../Components/TripsMetricsCards'
import { TripsTable } from '../Components/TripsTable'
import { DiscrepancyHoldsTable } from '../Components/DiscrepancyHoldsTable'
import { TripFilterDrawer, type TripFilterValues, type TripsTabId } from '../Components/TripFilterDrawer'
import { CreateTripModal } from '../Components/CreateTripModal'
import { CreateB2CTripModal } from '../Components/CreateB2CTripModal'
import { B2CPackagesModal } from '../Components/B2CPackagesModal'
import { WorkTypeTemplatesModal } from '../Components/WorkTypeTemplatesModal'
import { CreateBackdatedTripModal } from '../Components/CreateBackdatedTripModal'
import { PendingBackdatedReviewsModal } from '../Components/PendingBackdatedReviewsModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { EditPreStartTripModal } from '../Components/EditPreStartTripModal'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { ResolveOdometerModal } from '../Components/ResolveOdometerModal'
import { useTripsList, useTripsSummary, usePendingBackdatedReviews } from '../Hooks/UseTripQueries'
import { useDiscrepanciesList } from '../Hooks/UseOdometerQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useDebounce } from '@/Hooks/UseDebounce'
import type { Trip, TripStatus, TripCategory, DiscrepancyListItem } from '../Types'

const STATUS_LABELS: Record<TripsTabId, string> = {
  ALL: 'All Trips',
  UNASSIGNED: 'Unassigned',
  ASSIGNED: 'Assigned',
  STARTED: 'Active',
  DELAYED: 'Delayed',
  COMPLETED: 'Completed',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
  INTERRUPTED: 'Interrupted',
  VARIANCE_HOLDS: 'Variance Holds',
}

export const TripsPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const currentAdmin = useAuthStore((s) => s.admin)
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const delayed = searchParams.get('delayed') === 'true'
  const varianceHolds = searchParams.get('tab') === 'variance-holds'
  const statusParam = searchParams.get('status') as TripStatus | null
  const statusTab: TripsTabId = delayed
    ? 'DELAYED'
    : varianceHolds
      ? 'VARIANCE_HOLDS'
      : statusParam || 'ALL'
  const regionParam = searchParams.get('regionId') || ''
  const selectedRegionIds = useMemo(
    () =>
      regionParam
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    [regionParam]
  )
  const serverRegionId = selectedRegionIds.length === 1 ? selectedRegionIds[0] : undefined
  const [delayedPage, setDelayedPage] = useState({ filterKey: '', number: 1 })

  useEffect(() => {
    const currentQ = searchParams.get('q') ?? ''
    if (debouncedSearch === currentQ) return
    updateParams((next) => {
      if (debouncedSearch) next.set('q', debouncedSearch)
      else next.delete('q')
    })
  }, [debouncedSearch, searchParams, updateParams])

  const setStatusTab = (tab: TripsTabId) => {
    if (tab === 'DELAYED') {
      setDelayedPage({ filterKey: '', number: 1 })
    }
    updateParams((next) => {
      next.delete('tab')
      next.delete('delayed')
      next.delete('status')
      if (tab === 'DELAYED') {
        next.set('delayed', 'true')
      } else if (tab === 'VARIANCE_HOLDS') {
        next.set('tab', 'variance-holds')
      } else if (tab !== 'ALL') {
        next.set('status', tab)
      }
    })
  }

  // Phase 2 Applied Filter State persisted in URL search params
  const appliedFilters: Omit<TripFilterValues, 'statusTab'> = useMemo(
    () => ({
      entityType: (searchParams.get('entity') as 'ALL' | 'B2B' | 'B2C') || 'ALL',
      category: (searchParams.get('category') as TripCategory | 'ALL') || 'ALL',
      b2cType: (searchParams.get('b2cType') as 'ALL' | 'ONE_WAY' | 'ROUND_TRIP') || 'ALL',
      selectedDate: searchParams.get('date') || '',
      includeCompleted: searchParams.get('completed') === 'true',
    }),
    [searchParams]
  )
  const setAppliedFilters = (
    updater:
      | Omit<TripFilterValues, 'statusTab'>
      | ((prev: Omit<TripFilterValues, 'statusTab'>) => Omit<TripFilterValues, 'statusTab'>)
  ) => {
    const nextFilters = typeof updater === 'function' ? updater(appliedFilters) : updater
    updateParams((next) => {
      if (nextFilters.entityType === 'ALL') next.delete('entity')
      else next.set('entity', nextFilters.entityType)
      if (nextFilters.category === 'ALL') next.delete('category')
      else next.set('category', nextFilters.category)
      if (nextFilters.b2cType === 'ALL') next.delete('b2cType')
      else next.set('b2cType', nextFilters.b2cType)
      if (!nextFilters.selectedDate) next.delete('date')
      else next.set('date', nextFilters.selectedDate)
      if (!nextFilters.includeCompleted) next.delete('completed')
      else next.set('completed', 'true')
    })
  }
  const setSelectedRegionIds = (ids: string[]) => {
    updateParams((next) => {
      if (ids.length > 0) next.set('regionId', ids.join(','))
      else next.delete('regionId')
    })
  }
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false)

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isB2CTripModalOpen, setIsB2CTripModalOpen] = useState(false)
  const [isB2CPackagesOpen, setIsB2CPackagesOpen] = useState(false)
  const [isWorkTypeTemplatesOpen, setIsWorkTypeTemplatesOpen] = useState(false)
  const [isCreateBackdatedOpen, setIsCreateBackdatedOpen] = useState(false)
  const [isPendingReviewsOpen, setIsPendingReviewsOpen] = useState(false)
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null)
  const [assigningTrip, setAssigningTrip] = useState<Trip | null>(null)
  const [resolvingDiscrepancy, setResolvingDiscrepancy] = useState<DiscrepancyListItem | null>(null)

  const { canViewPrices } = usePriceVisibility()
  const { hasRole, can, isSuperAdmin } = usePermission()
  const { data: regionsData } = useSafeRegionsQuery(
    currentAdmin ? { isActive: true, limit: 100 } : undefined
  )
  const permittedRegions = useMemo(() => {
    const items = regionsData?.items ?? []
    if (isSuperAdmin || can('regions:all')) return items
    const assignedIds = currentAdmin?.regionIds ?? []
    return assignedIds.length > 0 ? items.filter((r) => assignedIds.includes(r.id)) : []
  }, [regionsData?.items, isSuperAdmin, can, currentAdmin?.regionIds])
  const showRegionFilter =
    permittedRegions.length > 0 &&
    (isSuperAdmin || can('regions:all') || permittedRegions.length > 1)
  const canBookB2C = hasRole('SUPER_ADMIN', 'ADMIN')
  const canReviewBackdated =
    canBookB2C ||
    Boolean(currentAdmin?.role === 'LEAD_HEAD' && currentAdmin.leadHeadApprovals?.includes('BACKDATED_TRIP'))
  const canLogOfflineTrip = canBookB2C || Boolean(currentAdmin?.canCreateBackdatedTrips)

  const { data: summaryData, isLoading: isLoadingSummary } = useTripsSummary()
  const { data: pendingReviewsData } = usePendingBackdatedReviews(
    { page: 1, limit: 10 },
    { enabled: canReviewBackdated },
  )
  const pendingReviewsCount = pendingReviewsData?.pagination?.total ?? pendingReviewsData?.items?.length ?? 0

  const filterKey = JSON.stringify([
    regionParam,
    debouncedSearch,
    appliedFilters.entityType,
    appliedFilters.category,
    appliedFilters.b2cType,
    appliedFilters.selectedDate,
  ])
  const page = delayed && delayedPage.filterKey === filterKey ? delayedPage.number : 1

  // Standard trips list (when not viewing variance holds)
  const {
    data: tripsData,
    isLoading: isLoadingTrips,
    isError: isTripsError,
    error: tripsError,
    refetch,
  } = useTripsList({
    search: debouncedSearch || undefined,
    status: statusTab === 'VARIANCE_HOLDS' ? undefined : delayed ? 'ALL' : statusTab as TripStatus,
    delayed: delayed || undefined,
    regionId: serverRegionId,
    page: delayed ? page : undefined,
    entityType: appliedFilters.entityType,
    category: appliedFilters.category,
    b2cType: appliedFilters.b2cType,
    date: appliedFilters.selectedDate || undefined,
    includeCompleted: statusTab === 'COMPLETED' ? true : appliedFilters.includeCompleted,
    limit: 25,
  })

  // Distance variance holds list (FR-609, FR-904)
  const {
    data: discrepanciesData,
    isLoading: isLoadingDiscrepancies,
    refetch: refetchDiscrepancies,
  } = useDiscrepanciesList({
    isDiscrepancyHeld: true,
  })

  const trips = useMemo(() => {
    const rawTrips = tripsData?.data || []
    if (
      selectedRegionIds.length > 1 &&
      selectedRegionIds.length < permittedRegions.length
    ) {
      return rawTrips.filter(
        (t) => t.pickupRegionId && selectedRegionIds.includes(t.pickupRegionId)
      )
    }
    return rawTrips
  }, [tripsData?.data, selectedRegionIds, permittedRegions.length])
  const activeSelectedTrip = useMemo(
    () => (selectedTrip ? trips.find((t) => t.id === selectedTrip.id) ?? selectedTrip : null),
    [selectedTrip, trips],
  )
  const heldItems = useMemo(() => discrepanciesData?.items || [], [discrepanciesData?.items])
  const heldCount = heldItems.length

  const filteredDiscrepancies = useMemo(() => {
    if (!debouncedSearch) return heldItems
    const q = debouncedSearch.toLowerCase()
    return heldItems.filter(
      (item) =>
        item.trip.code.toLowerCase().includes(q) ||
        item.trip.company.toLowerCase().includes(q) ||
        (item.trip.driver.user.fullName && item.trip.driver.user.fullName.toLowerCase().includes(q)) ||
        (item.trip.driver.user.phone && item.trip.driver.user.phone.toLowerCase().includes(q)) ||
        item.trip.driver.driverCode.toLowerCase().includes(q)
    )
  }, [heldItems, debouncedSearch])

  const handleTripCreated = (outsourcedTripId?: string) => {
    void refetch()
    if (outsourcedTripId) navigate(`/trips/${outsourcedTripId}`)
  }

  const handleOpenTripFromHold = (tripId: string) => {
    navigate(`/trips/${tripId}`)
  }

  const activeFilterCount =
    (statusTab !== 'ALL' ? 1 : 0) +
    (appliedFilters.entityType !== 'ALL' ? 1 : 0) +
    (appliedFilters.category !== 'ALL' ? 1 : 0) +
    (appliedFilters.b2cType !== 'ALL' ? 1 : 0) +
    (appliedFilters.selectedDate ? 1 : 0) +
    (selectedRegionIds.length > 0 ? 1 : 0) +
    (appliedFilters.includeCompleted ? 1 : 0)

  const hasAdvancedFilters = activeFilterCount > 0

  const handleResetFilters = () => {
    updateParams((next) => {
      next.delete('tab')
      next.delete('delayed')
      next.delete('status')
      next.delete('entity')
      next.delete('category')
      next.delete('b2cType')
      next.delete('date')
      next.delete('regionId')
      next.delete('completed')
    })
  }

  const secondaryActionItems: DropdownMenuItem[] = [
    ...(canReviewBackdated
      ? [
          {
            id: 'offline-reviews',
            label: 'Offline Reviews',
            icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />,
            badge: pendingReviewsCount > 0 ? String(pendingReviewsCount) : undefined,
            onClick: () => setIsPendingReviewsOpen(true),
          },
        ]
      : []),
    ...(canLogOfflineTrip
      ? [
          {
            id: 'log-offline-trip',
            label: 'Log Offline Trip',
            icon: <History className="w-3.5 h-3.5 text-primary" />,
            onClick: () => setIsCreateBackdatedOpen(true),
          },
        ]
      : []),
    ...(canViewPrices
      ? [
          {
            id: 'b2c-packages',
            label: 'B2C Packages',
            icon: <Package className="w-3.5 h-3.5 text-primary" />,
            onClick: () => setIsB2CPackagesOpen(true),
          },
        ]
      : []),
    ...(canReviewBackdated
      ? [
          {
            id: 'work-type-checklists',
            label: 'Work Type Checklists',
            icon: <ListChecks className="w-3.5 h-3.5 text-primary" />,
            onClick: () => setIsWorkTypeTemplatesOpen(true),
          },
        ]
      : []),
  ]

  return (
    <div className="@container space-y-5">
      {/* Action Header: 1 Primary CTA + Secondary Menu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-text-muted">
          Monitor active dispatches, triage unassigned bookings, and resolve odometer variance holds.
        </p>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {secondaryActionItems.length > 0 && (
            <DropdownMenu
              align="right"
              items={secondaryActionItems}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 font-semibold"
                >
                  <MoreHorizontal className="w-4 h-4 text-text-muted" />
                  <span>Tools</span>
                  {pendingReviewsCount > 0 && canReviewBackdated && (
                    <span className="bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                      {pendingReviewsCount}
                    </span>
                  )}
                </Button>
              }
            />
          )}

          {canBookB2C && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsB2CTripModalOpen(true)}
              size="sm"
              className="h-9 border-purple-200 text-primary hover:bg-purple-50 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book B2C Trip</span>
            </Button>
          )}

          {canBookB2C && (
            <Button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              size="sm"
              className="h-9 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Trip</span>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Stat Cards */}
      <TripsMetricsCards summary={summaryData} isLoading={isLoadingSummary} />

      {/* Search & Filter Toolbar */}
      <div className="@container p-3.5 sm:p-4 bg-surface border border-border rounded-2xl space-y-3 shadow-2xs">
        <div className="flex items-center gap-2.5 w-full">
          <div className="flex-1 min-w-0">
            <Input
              type="search"
              aria-label="Search trips"
              leftIcon={<Search className="size-4" />}
              placeholder="Search code, client, phone, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 text-xs bg-page"
            />
          </div>

            {showRegionFilter && (
              <RegionFilterDropdown
                selectedRegionIds={selectedRegionIds}
                onChange={setSelectedRegionIds}
                label="Filter by Region"
                ariaLabel="Filter by region"
                forceVisible
                regions={permittedRegions}
              />
            )}

          <Button
            type="button"
            variant={isFilterDrawerOpen || hasAdvancedFilters ? 'primary' : 'outline'}
            size="sm"
            aria-expanded={isFilterDrawerOpen}
            aria-label="Filters"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="h-9 px-3.5 text-xs font-semibold shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                  isFilterDrawerOpen || hasAdvancedFilters
                    ? 'bg-white text-primary'
                    : 'bg-primary text-white'
                }`}
              >
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Active Filter Chips */}
        {hasAdvancedFilters && (
          <div className="pt-2.5 border-t border-border flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold text-text-muted">Active:</span>
            {statusTab !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>Status: {STATUS_LABELS[statusTab]}</span>
                <button
                  type="button"
                  onClick={() => setStatusTab('ALL')}
                  aria-label="Clear status filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {appliedFilters.entityType !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>Entity: {appliedFilters.entityType}</span>
                <button
                  type="button"
                  onClick={() => setAppliedFilters((prev) => ({ ...prev, entityType: 'ALL' }))}
                  aria-label="Clear entity filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {appliedFilters.category !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>Category: {appliedFilters.category}</span>
                <button
                  type="button"
                  onClick={() => setAppliedFilters((prev) => ({ ...prev, category: 'ALL' }))}
                  aria-label="Clear category filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {appliedFilters.b2cType !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>B2C: {appliedFilters.b2cType}</span>
                <button
                  type="button"
                  onClick={() => setAppliedFilters((prev) => ({ ...prev, b2cType: 'ALL' }))}
                  aria-label="Clear B2C type filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {appliedFilters.selectedDate && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>Date: {appliedFilters.selectedDate}</span>
                <button
                  type="button"
                  onClick={() => setAppliedFilters((prev) => ({ ...prev, selectedDate: '' }))}
                  aria-label="Clear date filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {appliedFilters.includeCompleted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>Include Completed</span>
                <button
                  type="button"
                  onClick={() => setAppliedFilters((prev) => ({ ...prev, includeCompleted: false }))}
                  aria-label="Clear completed filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedRegionIds.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-page border border-border font-medium">
                <span>
                  {selectedRegionIds.length === 1
                    ? `Region: ${permittedRegions.find((r) => r.id === selectedRegionIds[0])?.name || '1 selected'}`
                    : `Regions: ${selectedRegionIds.length} selected`}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRegionIds([])}
                  aria-label="Clear region filter"
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[11px] font-semibold text-primary hover:underline ml-auto cursor-pointer"
            >
              Reset all
            </button>
          </div>
        )}
      </div>

      {/* Content View: Standard Table vs. Variance Holds Queue */}
      {statusTab === 'VARIANCE_HOLDS' ? (
        <DiscrepancyHoldsTable
          items={filteredDiscrepancies}
          isLoading={isLoadingDiscrepancies}
          onSelectTrip={handleOpenTripFromHold}
          onResolve={(item) => setResolvingDiscrepancy(item)}
        />
      ) : isTripsError ? (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-4">
          <div className="text-xs text-rose-800">
            <p className="font-semibold">Failed to load trips</p>
            <p className="mt-0.5 text-rose-700">
              {tripsError instanceof Error ? tripsError.message : 'Unable to fetch trips from server.'}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="border-rose-300 text-rose-800 hover:bg-rose-100 text-xs"
          >
            Retry
          </Button>
        </div>
      ) : (
        <TripsTable
          trips={trips}
          isLoading={isLoadingTrips}
          onSelectTrip={(trip) =>
            navigate(`/trips/${trip.id}`, {
              state: { from: `${location.pathname}${location.search}` },
            })
          }
          onAssignDriver={(trip) => setAssigningTrip(trip)}
          onEditTrip={(trip) => setEditingTrip(trip)}
        />
      )}

      {delayed && tripsData && tripsData.total > tripsData.limit && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setDelayedPage({ filterKey, number: page - 1 })}
          >
            Previous
          </Button>
          <span>Page {page} of {Math.ceil(tripsData.total / tripsData.limit)}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page * tripsData.limit >= tripsData.total}
            onClick={() => setDelayedPage({ filterKey, number: page + 1 })}
          >
            Next
          </Button>
        </div>
      )}

      {/* Create Trip Modal with Map Location Picker */}
      {isCreateModalOpen && (
        <CreateTripModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={handleTripCreated}
        />
      )}

      {/* Book B2C Trip Modal */}
      {isB2CTripModalOpen && (
        <CreateB2CTripModal
          isOpen={isB2CTripModalOpen}
          onClose={() => setIsB2CTripModalOpen(false)}
          onSuccess={handleTripCreated}
        />
      )}

      {/* B2C Packages Management Modal */}
      {isB2CPackagesOpen && (
        <B2CPackagesModal
          isOpen={isB2CPackagesOpen}
          onClose={() => setIsB2CPackagesOpen(false)}
        />
      )}

      {/* Create Back-Dated Trip Modal (FR-1105) */}
      {isCreateBackdatedOpen && (
        <CreateBackdatedTripModal
          isOpen={isCreateBackdatedOpen}
          onClose={() => setIsCreateBackdatedOpen(false)}
          onSuccess={handleTripCreated}
        />
      )}

      {/* Pending Back-Dated Reviews Modal (FR-1106, FR-1202) */}
      {canReviewBackdated && isPendingReviewsOpen && (
        <PendingBackdatedReviewsModal
          isOpen={isPendingReviewsOpen}
          onClose={() => setIsPendingReviewsOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {/* Trip Detail Drawer */}
      <TripDetailDrawer
        trip={activeSelectedTrip}
        isOpen={Boolean(activeSelectedTrip)}
        onClose={() => setSelectedTrip(null)}
        onAssignDriver={(trip) => {
          setSelectedTrip(null)
          setAssigningTrip(trip)
        }}
      />

      {/* Quick Pre-Start Edit Modal from Trips Table */}
      {editingTrip && (
        <EditPreStartTripModal
          trip={editingTrip}
          isOpen={Boolean(editingTrip)}
          onClose={() => setEditingTrip(null)}
          onSuccess={() => refetch()}
        />
      )}

      {/* Assign Driver Modal */}
      {Boolean(assigningTrip) && (
        <AssignDriverModal
          trip={assigningTrip}
          isOpen={Boolean(assigningTrip)}
          onClose={() => setAssigningTrip(null)}
          onSuccess={() => refetch()}
        />
      )}

      {/* Resolve Variance Modal from Table */}
      {Boolean(resolvingDiscrepancy) && (
        <ResolveOdometerModal
          tripId={resolvingDiscrepancy!.tripId}
          tripCode={resolvingDiscrepancy!.trip.code}
          driverName={
            resolvingDiscrepancy!.trip.driver.user.fullName ||
            resolvingDiscrepancy!.trip.driver.driverCode
          }
          odometerDistanceKm={resolvingDiscrepancy!.odometerDistanceKm ?? 0}
          gpsDistanceKm={resolvingDiscrepancy!.gpsDistanceKm}
          discrepancyPercent={resolvingDiscrepancy!.discrepancyPercent}
          driverExplanation={resolvingDiscrepancy!.driverExplanation}
          isOpen={Boolean(resolvingDiscrepancy)}
          onClose={() => setResolvingDiscrepancy(null)}
          onSuccess={() => {
            refetchDiscrepancies()
            refetch()
          }}
        />
      )}
      {isWorkTypeTemplatesOpen && (
        <WorkTypeTemplatesModal
          isOpen={isWorkTypeTemplatesOpen}
          onClose={() => setIsWorkTypeTemplatesOpen(false)}
        />
      )}

      <TripFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={{ statusTab, ...appliedFilters }}
        heldCount={heldCount}
        onApply={({ statusTab: nextStatus, ...rest }) => {
          setStatusTab(nextStatus)
          setAppliedFilters(rest)
        }}
        onReset={handleResetFilters}
      />
    </div>
  )
}

