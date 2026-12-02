import { useState, useEffect } from 'react'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import { useLiveTrips } from '../Hooks/UseTelemetryQueries'
import { useDebounce } from '@/Hooks/UseDebounce'
import { LiveTelemetryMetricsCards } from '../Components/LiveTelemetryMetricsCards'
import { LiveTelemetryFilters } from '../Components/LiveTelemetryFilters'
import { LiveTelemetryTable } from '../Components/LiveTelemetryTable'
import { LiveTripDetailDrawer } from '../Components/LiveTripDetailDrawer'
import type { DelayStatusFilter, LiveTrip } from '../Types'

export function LiveMonitorPage() {
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const delayStatus = (searchParams.get('delay') as DelayStatusFilter) || 'ALL'
  const vehicleType = searchParams.get('vehicle') || 'ALL'
  const district = searchParams.get('district') || ''

  useEffect(() => {
    const currentQ = searchParams.get('q') ?? ''
    if (debouncedSearch === currentQ) return
    updateParams((next) => {
      if (debouncedSearch) next.set('q', debouncedSearch)
      else next.delete('q')
      next.delete('page')
    })
  }, [debouncedSearch, searchParams, updateParams])

  const setPage = (nextPage: number) => {
    updateParams((next) => {
      if (nextPage <= 1) next.delete('page')
      else next.set('page', String(nextPage))
    })
  }
  const setDelayStatus = (v: DelayStatusFilter) => {
    updateParams((next) => {
      if (v === 'ALL') next.delete('delay')
      else next.set('delay', v)
      next.delete('page')
    })
  }
  const setVehicleType = (v: string) => {
    updateParams((next) => {
      if (v === 'ALL') next.delete('vehicle')
      else next.set('vehicle', v)
      next.delete('page')
    })
  }
  const setDistrict = (v: string) => {
    updateParams((next) => {
      if (v) next.set('district', v)
      else next.delete('district')
      next.delete('page')
    })
  }

  const [selectedTrip, setSelectedTrip] = useState<LiveTrip | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const { data, isLoading, isFetching, isError, refetch } = useLiveTrips({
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
      {isError ? (
        <QueryErrorState
          title="Failed to load live monitor"
          message="Could not fetch en-route trip telemetry. Please try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <LiveTelemetryTable
          trips={data?.trips || []}
          pagination={data?.pagination}
          onPageChange={setPage}
          onInspectTrip={handleOpenDrawer}
          isLoading={isLoading}
        />
      )}

      {/* Slide-over Telemetry Inspection Drawer */}
      <LiveTripDetailDrawer
        trip={selectedTrip}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
      />
    </div>
  )
}
