import { useState } from 'react'
import { useLiveTrips } from '../Hooks/UseTelemetryQueries'
import { LiveTelemetryMetricsCards } from '../Components/LiveTelemetryMetricsCards'
import { LiveTelemetryFilters } from '../Components/LiveTelemetryFilters'
import { LiveTelemetryTable } from '../Components/LiveTelemetryTable'
import { LiveTripDetailDrawer } from '../Components/LiveTripDetailDrawer'
import type { DelayStatusFilter, LiveTrip } from '../Types'

export function LiveMonitorPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [delayStatus, setDelayStatus] = useState<DelayStatusFilter>('ALL')
  const [vehicleType, setVehicleType] = useState('ALL')
  const [hasConcern, setHasConcern] = useState<boolean | undefined>(undefined)
  const [district, setDistrict] = useState('')

  const [selectedTrip, setSelectedTrip] = useState<LiveTrip | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const { data, isLoading, isFetching, refetch } = useLiveTrips({
    page,
    limit: 10,
    search: search.trim() || undefined,
    delayStatus: delayStatus !== 'ALL' ? delayStatus : undefined,
    vehicleType: vehicleType !== 'ALL' ? vehicleType : undefined,
    hasConcern,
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

  const handleHasConcernToggle = () => {
    setHasConcern((prev) => (prev === true ? undefined : true))
    setPage(1)
  }

  return (
    <div className="space-y-6">
      {/* Live Stream Status Badge */}
      <div className="flex items-center justify-end">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          <span>Real-time GPS Stream Active</span>
        </div>
      </div>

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
        hasConcern={hasConcern}
        onHasConcernToggle={handleHasConcernToggle}
        district={district}
        onDistrictChange={(v) => {
          setDistrict(v)
          setPage(1)
        }}
        onRefresh={() => refetch()}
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
