import React, { useState, useMemo, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { Plus, Search, Package, ShieldAlert, History, Filter, RotateCcw, ListChecks } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import { RegionFilterDropdown } from '@/Components/Ui/RegionFilterDropdown'
import { TripsMetricsCards } from '../Components/TripsMetricsCards'
import { TripsTable } from '../Components/TripsTable'
import { DiscrepancyHoldsTable } from '../Components/DiscrepancyHoldsTable'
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

type TripsTabId = TripStatus | 'DELAYED' | 'VARIANCE_HOLDS'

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

  // Filter states persisted in URL search params
  const entityType = (searchParams.get('entity') as 'ALL' | 'B2B' | 'B2C') || 'ALL'
  const category = (searchParams.get('category') as TripCategory | 'ALL') || 'ALL'
  const b2cType = (searchParams.get('b2cType') as 'ALL' | 'ONE_WAY' | 'ROUND_TRIP') || 'ALL'
  const selectedDate = searchParams.get('date') || ''
  const includeCompleted = searchParams.get('completed') === 'true'

  const setEntityType = (val: 'ALL' | 'B2B' | 'B2C') => {
    updateParams((next) => {
      if (val === 'ALL') next.delete('entity')
      else next.set('entity', val)
      if (val === 'B2B') next.delete('b2cType')
      if (val === 'B2C') next.delete('category')
    })
  }
  const setCategory = (val: TripCategory | 'ALL') => {
    updateParams((next) => {
      if (val === 'ALL') next.delete('category')
      else next.set('category', val)
    })
  }
  const setB2cType = (val: 'ALL' | 'ONE_WAY' | 'ROUND_TRIP') => {
    updateParams((next) => {
      if (val === 'ALL') next.delete('b2cType')
      else next.set('b2cType', val)
    })
  }
  const setSelectedDate = (val: string) => {
    updateParams((next) => {
      if (val) next.set('date', val)
      else next.delete('date')
    })
  }
  const setSelectedRegionIds = (ids: string[]) => {
    updateParams((next) => {
      if (ids.length > 0) next.set('regionId', ids.join(','))
      else next.delete('regionId')
    })
  }
  const setIncludeCompleted = (val: boolean) => {
    updateParams((next) => {
      if (val) next.set('completed', 'true')
      else next.delete('completed')
    })
  }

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
  const { data: pendingReviewsData } = usePendingBackdatedReviews({ page: 1, limit: 10 })
  const pendingReviewsCount = pendingReviewsData?.pagination?.total ?? pendingReviewsData?.items?.length ?? 0

  const filterKey = JSON.stringify([regionParam, debouncedSearch, entityType, category, b2cType, selectedDate])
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
    entityType,
    category,
    b2cType,
    date: selectedDate || undefined,
    includeCompleted: statusTab === 'COMPLETED' ? true : includeCompleted,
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

  const tabs: { id: TripsTabId; label: string; badge?: number }[] = [
    { id: 'ALL', label: 'All Trips' },
    { id: 'UNASSIGNED', label: 'Unassigned' },
    { id: 'ASSIGNED', label: 'Assigned' },
    { id: 'STARTED', label: 'Active' },
    { id: 'DELAYED', label: 'Delayed' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'VARIANCE_HOLDS', label: 'Variance Holds', badge: heldCount },
  ]

  const hasAdvancedFilters =
    entityType !== 'ALL' ||
    category !== 'ALL' ||
    b2cType !== 'ALL' ||
    Boolean(selectedDate) ||
    selectedRegionIds.length > 0 ||
    includeCompleted

  const handleResetFilters = () => {
    updateParams((next) => {
      next.delete('entity')
      next.delete('category')
      next.delete('b2cType')
      next.delete('date')
      next.delete('regionId')
      next.delete('completed')
    })
  }

  return (
    <div className="@container space-y-6">
      {/* Action Header */}
      <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
        {canReviewBackdated && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsPendingReviewsOpen(true)}
            size="sm"
            className="h-9 border-amber-300 text-amber-800 hover:bg-amber-50 font-semibold"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            <span>Offline Reviews</span>
            {pendingReviewsCount > 0 && (
              <span className="bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full ml-0.5">
                {pendingReviewsCount}
              </span>
            )}
          </Button>
        )}

        {canLogOfflineTrip && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsCreateBackdatedOpen(true)}
            size="sm"
            className="h-9 border-purple-200 text-primary hover:bg-purple-50 font-semibold"
          >
            <History className="w-3.5 h-3.5" />
            <span>Log Offline Trip</span>
          </Button>
        )}

        {canViewPrices && <Button
          type="button"
          variant="outline"
          onClick={() => setIsB2CPackagesOpen(true)}
          size="sm"
          className="h-9 border-purple-200 text-primary hover:bg-purple-50 font-semibold"
        >
          <Package className="w-3.5 h-3.5" />
          <span>B2C Packages</span>
        </Button>}

        {canReviewBackdated && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsWorkTypeTemplatesOpen(true)}
            className="border-purple-200 text-primary hover:bg-purple-50 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Work Type Checklists</span>
          </Button>
        )}

        {canBookB2C && <Button
          type="button"
          onClick={() => setIsB2CTripModalOpen(true)}
          size="sm"
          className="h-9 bg-purple-700 hover:bg-purple-800 font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Book B2C Trip</span>
        </Button>}

        {canBookB2C && <Button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          size="sm"
          className="h-9 font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Trip</span>
        </Button>}
      </div>

      {/* KPI Stat Cards */}
      <TripsMetricsCards summary={summaryData} isLoading={isLoadingSummary} />

      {/* Filter and Search Bar */}
      <div className="@container p-4 bg-surface border border-border rounded-2xl space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((tab) => {
              const isActive = statusTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusTab(tab.id)}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-page text-text-muted hover:text-text hover:bg-gray-200/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isActive ? 'bg-white text-primary' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Search Input */}
          <div className="w-full @min-[54rem]:w-80">
            <Input
              type="search"
              aria-label="Search trips"
              leftIcon={<Search className="size-4" />}
              placeholder="Search code, client, phone, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 text-xs bg-page"
            />
          </div>
        </div>

        {/* Phase 2 Filter Controls Row (FR-901 to FR-905) */}
        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-text-muted font-semibold text-[11px] uppercase mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filters:</span>
            </div>

            {/* Region Filter (Multi-select optional) */}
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

            {/* Entity Filter (FR-903) */}
            <div className="w-32">
              <Select
                id="filter-entity-type"
                value={entityType}
                onChange={(val) => setEntityType(val as 'ALL' | 'B2B' | 'B2C')}
                options={[
                  { value: 'ALL', label: 'All Entities' },
                  { value: 'B2B', label: 'B2B Corporate' },
                  { value: 'B2C', label: 'B2C Retail' },
                ]}
              />
            </div>

            {/* B2B Category Filter (FR-903) */}
            {entityType !== 'B2C' && (
              <div className="w-40">
                <Select
                  id="filter-category"
                  value={category}
                  onChange={(val) => setCategory(val as TripCategory | 'ALL')}
                  options={[
                    { value: 'ALL', label: 'All Categories' },
                    { value: 'DELIVERY', label: 'Delivery' },
                    { value: 'RETURN', label: 'Return' },
                    { value: 'VEHICLE_CHANGE', label: 'Vehicle Change' },
                    { value: 'OTHER_WORKS', label: 'Other Works' },
                  ]}
                />
              </div>
            )}

            {/* B2C Trip Type Filter (FR-903) */}
            {entityType !== 'B2B' && (
              <div className="w-36">
                <Select
                  id="filter-b2c-type"
                  value={b2cType}
                  onChange={(val) => setB2cType(val as 'ALL' | 'ONE_WAY' | 'ROUND_TRIP')}
                  options={[
                    { value: 'ALL', label: 'All B2C Types' },
                    { value: 'ONE_WAY', label: 'One Way' },
                    { value: 'ROUND_TRIP', label: 'Round Trip' },
                  ]}
                />
              </div>
            )}

            {/* Date Filter (FR-903) */}
            <div className="w-36">
              <Input
                id="filter-trip-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-10 text-xs bg-page"
                title="Filter by execution date"
              />
            </div>

            {/* FR-901: Hide/Show Completed Trips for Today */}
            {statusTab !== 'COMPLETED' && !delayed && (
              <label
                htmlFor="toggle-include-completed"
                className="flex h-10 items-center gap-1.5 text-xs text-text-muted hover:text-text cursor-pointer select-none bg-page px-2.5 rounded-xl border border-border"
              >
                <input
                  id="toggle-include-completed"
                  type="checkbox"
                  checked={includeCompleted}
                  onChange={(e) => setIncludeCompleted(e.target.checked)}
                  className="rounded border-gray-300 text-primary focus:ring-primary h-3.5 w-3.5"
                />
                <span>Include Completed</span>
              </label>
            )}
          </div>

          {/* Reset Filters */}
          {hasAdvancedFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="h-10 text-text-muted hover:text-text"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </Button>
          )}
        </div>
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
      {isPendingReviewsOpen && (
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
    </div>
  )
}

