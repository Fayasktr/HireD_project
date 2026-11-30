import { useState } from 'react'
import { useLiveTrips } from '../Hooks/UseTelemetryQueries'
import { useDebounce } from '@/Hooks/UseDebounce'
import { LiveTelemetryMetricsCards } from '../Components/LiveTelemetryMetricsCards'
import { LiveTelemetryFilters } from '../Components/LiveTelemetryFilters'
import { LiveTelemetryTable } from '../Components/LiveTelemetryTable'
import { LiveTripDetailDrawer } from '../Components/LiveTripDetailDrawer'
import type { DelayStatusFilter, LiveTrip } from '../Types'

export function LiveMonitorPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const [delayStatus, setDelayStatus] = useState<DelayStatusFilter>('ALL')
  const [vehicleType, setVehicleType] = useState('ALL')
  const [district, setDistrict] = useState('')

  const [selectedTrip, setSelectedTrip] = useState<LiveTrip | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const { data, isLoading, isFetching, refetch } = useLiveTrips({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    delayStatus: delayStatus !== 'ALL' ? delayStatus : undefined,
    vehicleType: vehicleType !== 'ALL' ? vehicleType : undefined,
    district: district.trim() || undefined,
  })

  const handleOpenDrawer = (trip: LiveTrip) => {
    setSelectedTrip(trip)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedTrip(null)
  }

  return (
    <div className="space-y-6">
      {/* KPI Metrics Summary Cards */}
      <LiveTelemetryMetricsCards
        summary={data?.summary}
        isLoading={isLoading}
      />

      {/* Filter Controls */}
      <LiveTelemetryFilters
        search={search}
        onSearchChange={(v) => {
          setSearch(v)
          setPage(1)
        }}
        delayStatus={delayStatus}
        onDelayStatusChange={(v) => {
          setDelayStatus(v)
          setPage(1)
        }}
        vehicleType={vehicleType}
        onVehicleTypeChange={(v) => {
          setVehicleType(v)
          setPage(1)
        }}
        district={district}
        onDistrictChange={(v) => {
          setDistrict(v)
          setPage(1)
        }}
        onRefresh={() => void refetch()}
        isFetching={isFetching}
      />

      {/* En-Route Fleet Roster Table */}
      <LiveTelemetryTable
        trips={data?.trips || []}
        pagination={data?.pagination}
        onPageChange={setPage}
        onInspectTrip={handleOpenDrawer}
        isLoading={isLoading}
      />

      {/* Slide-over Telemetry Inspection Drawer */}
      <LiveTripDetailDrawer
        trip={selectedTrip}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
      />
    </div>
  )
}
