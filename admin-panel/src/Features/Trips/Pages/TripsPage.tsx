import React, { useState, useMemo } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { TripsMetricsCards } from '../Components/TripsMetricsCards'
import { TripsTable } from '../Components/TripsTable'
import { DiscrepancyHoldsTable } from '../Components/DiscrepancyHoldsTable'
import { CreateTripModal } from '../Components/CreateTripModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { ResolveOdometerModal } from '../Components/ResolveOdometerModal'
import { useTripsList, useTripsSummary } from '../Hooks/UseTripQueries'
import { useDiscrepanciesList } from '../Hooks/UseOdometerQueries'
import { tripsApi } from '../Api/TripsApi'
import { useDebounce } from '@/Hooks/UseDebounce'
import type { Trip, TripStatus, DiscrepancyListItem } from '../Types'

type TripsTabId = TripStatus | 'VARIANCE_HOLDS'

export const TripsPage: React.FC = () => {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const [statusTab, setStatusTab] = useState<TripsTabId>('ALL')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [assigningTrip, setAssigningTrip] = useState<Trip | null>(null)
  const [resolvingDiscrepancy, setResolvingDiscrepancy] = useState<DiscrepancyListItem | null>(null)

  const { data: summaryData, isLoading: isLoadingSummary } = useTripsSummary()

  // Standard trips list (when not viewing variance holds)
  const { data: tripsData, isLoading: isLoadingTrips, refetch } = useTripsList({
    search: debouncedSearch || undefined,
    status: statusTab === 'VARIANCE_HOLDS' ? undefined : (statusTab as TripStatus),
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

  const trips = tripsData?.data || []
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

  const handleOpenTripFromHold = async (tripId: string) => {
    const existing = trips.find((t) => t.id === tripId)
    if (existing) {
      setSelectedTrip(existing)
      return
    }
    try {
      const fetched = await tripsApi.getTripById(tripId)
      if (fetched) {
        setSelectedTrip(fetched)
      }
    } catch {
      // ignore
    }
  }

  const tabs: { id: TripsTabId; label: string; badge?: number }[] = [
    { id: 'ALL', label: 'All Trips' },
    { id: 'UNASSIGNED', label: 'Unassigned' },
    { id: 'ASSIGNED', label: 'Assigned' },
    { id: 'STARTED', label: 'Active' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'VARIANCE_HOLDS', label: 'Variance Holds', badge: heldCount },
  ]

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex items-center justify-end">
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-primary hover:bg-primary-dark text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create Trip
        </Button>
      </div>

      {/* KPI Stat Cards */}
      <TripsMetricsCards summary={summaryData} isLoading={isLoadingSummary} />

      {/* Filter and Search Bar */}
      <div className="p-4 bg-surface border border-border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const isActive = statusTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setStatusTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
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
        <div className="w-full md:w-80 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <Input
            type="text"
            placeholder="Search code, client, phone, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 text-xs bg-page"
          />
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
      ) : (
        <TripsTable
          trips={trips}
          isLoading={isLoadingTrips}
          onSelectTrip={(trip) => setSelectedTrip(trip)}
          onAssignDriver={(trip) => setAssigningTrip(trip)}
        />
      )}

      {/* Create Trip Modal with Map Location Picker */}
      {isCreateModalOpen && (
        <CreateTripModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {/* Trip Detail Drawer */}
      <TripDetailDrawer
        trip={selectedTrip}
        isOpen={Boolean(selectedTrip)}
        onClose={() => setSelectedTrip(null)}
        onAssignDriver={(trip) => {
          setSelectedTrip(null)
          setAssigningTrip(trip)
        }}
      />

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
    </div>
  )
}

