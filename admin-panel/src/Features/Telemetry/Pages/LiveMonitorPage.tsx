import { useState } from 'react'
import { Radio, ShieldAlert } from 'lucide-react'
import { useLiveTrips, useDriverConcerns } from '../Hooks/UseTelemetryQueries'
import { LiveTelemetryMetricsCards } from '../Components/LiveTelemetryMetricsCards'
import { LiveTelemetryFilters } from '../Components/LiveTelemetryFilters'
import { LiveTelemetryTable } from '../Components/LiveTelemetryTable'
import { LiveTripDetailDrawer } from '../Components/LiveTripDetailDrawer'
import { DriverConcernsDesk } from '../Components/DriverConcernsDesk'
import type { DelayStatusFilter, LiveTrip } from '../Types'

type TrackingDeskView = 'live-fleet' | 'concerns-desk'

export function LiveMonitorPage() {
  const [activeView, setActiveView] = useState<TrackingDeskView>('live-fleet')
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

  // Fetch concerns to keep pending counter synchronized
  const { data: concernsData, refetch: refetchConcerns } = useDriverConcerns()
  const pendingConcernsCount = concernsData?.summary?.pendingCount ?? data?.summary?.concernsCount ?? 0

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
      {/* Header & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary animate-pulse" />
            <h1 className="text-xl font-bold text-text">
              Live Fleet Telemetry & Tracking Desk
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-1">
            Real-time GPS coordinate stream, en-route delay alerts, and centralized driver concerns desk (leave & emergency).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          {/* Real-time GPS stream active indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Real-time GPS Stream Active</span>
          </div>

          {/* View Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Tracking Desk Views"
            className="bg-surface border border-border p-1 rounded-2xl flex items-center shadow-2xs"
          >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'live-fleet'}
            onClick={() => setActiveView('live-fleet')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeView === 'live-fleet'
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-muted hover:text-text hover:bg-page'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Active Fleet Telemetry</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'concerns-desk'}
            onClick={() => setActiveView('concerns-desk')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeView === 'concerns-desk'
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-muted hover:text-text hover:bg-page'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Driver Concerns Desk</span>
            {pendingConcernsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-600 text-white animate-pulse">
                {pendingConcernsCount}
              </span>
            )}
          </button>
        </div>
        </div>
      </div>

      {/* View 1: Active Fleet Telemetry Desk */}
      {activeView === 'live-fleet' && (
        <div className="space-y-6">
          {/* KPI Metrics Summary Cards */}
          <LiveTelemetryMetricsCards
            summary={data?.summary}
            isLoading={isLoading}
            onDistressClick={() => setActiveView('concerns-desk')}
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
            onRefresh={() => {
              refetch()
              refetchConcerns()
            }}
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
      )}

      {/* View 2: Centralized Driver Concerns Desk */}
      {activeView === 'concerns-desk' && (
        <DriverConcernsDesk
          onRefresh={() => {
            refetch()
            refetchConcerns()
          }}
        />
      )}
    </div>
  )
}
