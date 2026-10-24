import React, { useState } from 'react'
import { Plus, Search, Truck } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { TripsMetricsCards } from '../Components/TripsMetricsCards'
import { TripsTable } from '../Components/TripsTable'
import { CreateTripModal } from '../Components/CreateTripModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { useTripsList, useTripsSummary } from '../Hooks/UseTripQueries'
import type { Trip, TripStatus } from '../Types'

export const TripsPage: React.FC = () => {
  const [search, setSearch] = useState('')
  const [statusTab, setStatusTab] = useState<TripStatus>('ALL')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [assigningTrip, setAssigningTrip] = useState<Trip | null>(null)

  const { data: summaryData, isLoading: isLoadingSummary } = useTripsSummary()
  const { data: tripsData, isLoading: isLoadingTrips, refetch } = useTripsList({
    search: search || undefined,
    status: statusTab,
  })

  const trips = tripsData?.data || []

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2.5">
            <Truck className="w-7 h-7 text-primary" />
            Trips Management
          </h1>
          <p className="text-xs text-text-muted mt-1">
            Live operational dispatch, driver allocations, and OTP-verified delivery tracking
          </p>
        </div>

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
          {[
            { id: 'ALL', label: 'All Trips' },
            { id: 'UNASSIGNED', label: 'Unassigned' },
            { id: 'ASSIGNED', label: 'Assigned' },
            { id: 'STARTED', label: 'In Transit' },
            { id: 'COMPLETED', label: 'Completed' },
          ].map((tab) => {
            const isActive = statusTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setStatusTab(tab.id as TripStatus)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-page text-text-muted hover:text-text hover:bg-gray-200/60'
                }`}
              >
                {tab.label}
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

      {/* Full-width Card Grid */}
      <TripsTable
        trips={trips}
        isLoading={isLoadingTrips}
        onSelectTrip={(trip) => setSelectedTrip(trip)}
        onAssignDriver={(trip) => setAssigningTrip(trip)}
      />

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
    </div>
  )
}
