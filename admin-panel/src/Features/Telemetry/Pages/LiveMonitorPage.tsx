import { useState } from 'react'
import { Radio } from 'lucide-react'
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
    <div className="p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary animate-pulse" />
            <h1 className="text-xl font-bold text-text">
              Live Fleet Telemetry & Tracking Desk
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-1">
            Real-time GPS coordinate stream, dynamic delay status alerts, and en-route emergency concerns (Epic 09).
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-semibold self-start sm:self-auto">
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
