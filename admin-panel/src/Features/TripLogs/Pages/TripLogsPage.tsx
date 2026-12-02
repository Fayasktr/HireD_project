import React, { useState, useEffect } from 'react'
import { useQueryParamsUpdater } from '@/Hooks/UseQueryParamsUpdater'
import { Download, Search, ChevronLeft, ChevronRight, History } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { useDebounce } from '@/Hooks/UseDebounce'
import { tripsApi } from '@/Features/Trips/Api/TripsApi'
import { TripDetailDrawer } from '@/Features/Trips/Components/TripDetailDrawer'
import { AssignDriverModal } from '@/Features/Trips/Components/AssignDriverModal'
import type { Trip } from '@/Features/Trips/Types'
import { toast } from '@/Store/UseToastStore'
import { tripLogsApi } from '../Api/TripLogsApi'
import { TripLogsTable } from '../Components/TripLogsTable'
import { useResolvedTripLogsRegionId, useTripLogsList } from '../Hooks/UseTripLogsQueries'
import type { TripActivityCategory, TripActivityEventType } from '../Types'

type CategoryTab = 'ALL' | TripActivityCategory

const CATEGORY_TABS: { id: CategoryTab; label: string }[] = [
  { id: 'ALL', label: 'All Activity' },
  { id: 'DISPATCH', label: 'Dispatch' },
  { id: 'ASSIGNMENT', label: 'Assignments & Reassignments' },
  { id: 'EXECUTION', label: 'Execution' },
  { id: 'EDIT', label: 'Edits & Odometer' },
  { id: 'ISSUE', label: 'Concerns & Issues' },
  { id: 'FINANCIAL', label: 'Financial' },
  { id: 'APPROVAL', label: 'Approvals' },
]

const EVENT_TYPE_OPTIONS: { value: '' | TripActivityEventType; label: string }[] = [
  { value: '', label: 'All Event Types' },
  { value: 'TRIP_CREATED', label: 'Trip Created' },
  { value: 'DRIVER_ASSIGNED', label: 'Driver Assigned' },
  { value: 'DRIVER_REASSIGNED', label: 'Driver Reassigned' },
  { value: 'TRIP_EDITED', label: 'Trip Edited' },
  { value: 'TRIP_STARTED', label: 'Trip Started' },
  { value: 'TRIP_CLOSED', label: 'Trip Closed' },
  { value: 'TRIP_CANCELLED', label: 'Trip Cancelled' },
  { value: 'CONCERN_RAISED', label: 'Concern Raised' },
  { value: 'CONCERN_APPROVED', label: 'Concern Approved' },
  { value: 'CONCERN_REJECTED', label: 'Concern Rejected' },
  { value: 'VEHICLE_REPLACED', label: 'Vehicle Replaced' },
  { value: 'ODOMETER_DISCREPANCY_RESOLVED', label: 'Odometer Resolved' },
  { value: 'OUTSOURCED_SHARE_UPDATED', label: 'Outsourced Share Updated' },
  { value: 'BACKDATED_APPROVED', label: 'Backdated Approved' },
  { value: 'BACKDATED_REJECTED', label: 'Backdated Rejected' },
]

export const TripLogsPage: React.FC = () => {
  const [searchParams, updateParams] = useQueryParamsUpdater()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const debouncedSearch = useDebounce(search.trim(), 300)
  const category = (searchParams.get('category') as CategoryTab) || 'ALL'
  const eventType = (searchParams.get('event') as '' | TripActivityEventType) || ''
  const fromDate = searchParams.get('from') || ''
  const toDate = searchParams.get('to') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    const currentQ = searchParams.get('q') ?? ''
    if (debouncedSearch === currentQ) return
    updateParams((next) => {
      if (debouncedSearch) next.set('q', debouncedSearch)
      else next.delete('q')
      next.delete('page')
    })
  }, [debouncedSearch, searchParams, updateParams])

  const setCategory = (val: CategoryTab) => {
    updateParams((next) => {
      if (val === 'ALL') next.delete('category')
      else next.set('category', val)
      next.delete('page')
    })
  }
  const setEventType = (val: '' | TripActivityEventType) => {
    updateParams((next) => {
      if (!val) next.delete('event')
      else next.set('event', val)
      next.delete('page')
    })
  }
  const setFromDate = (val: string) => {
    updateParams((next) => {
      if (val) next.set('from', val)
      else next.delete('from')
      next.delete('page')
    })
  }
  const setToDate = (val: string) => {
    updateParams((next) => {
      if (val) next.set('to', val)
      else next.delete('to')
      next.delete('page')
    })
  }
  const setPage = (nextPage: number | ((p: number) => number)) => {
    const resolved = typeof nextPage === 'function' ? nextPage(page) : nextPage
    updateParams((next) => {
      if (resolved <= 1) next.delete('page')
      else next.set('page', String(resolved))
    })
  }

  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null)
  const [assigningTrip, setAssigningTrip] = useState<Trip | null>(null)

  const resolvedRegionId = useResolvedTripLogsRegionId()

  const { data, isLoading, isError, error, refetch } = useTripLogsList({
    page,
    limit: 25,
    search: debouncedSearch || undefined,
    category: category === 'ALL' ? undefined : category,
    eventType: eventType || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  })

  const logs = data?.logs ?? []
  const pagination = data?.pagination

  const handleSelectTrip = async (tripId: string) => {
    try {
      const trip = await tripsApi.getTripById(tripId)
      if (trip) {
        setSelectedTrip(trip)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load trip details')
    }
  }

  const handleExportCsv = async () => {
    setIsExporting(true)
    try {
      const blob = await tripLogsApi.exportTripLogsCsv({
        search: debouncedSearch || undefined,
        category: category === 'ALL' ? undefined : category,
        eventType: eventType || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        regionId: resolvedRegionId,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `trip-logs-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success('Trip logs CSV exported')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export trip logs')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-primary">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text">Trip Activity Logs</h1>
            <p className="text-xs text-text-muted">
              Complete audit trail of trip creation, driver assignments, reassignments, edits, and closures.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleExportCsv}
          disabled={isExporting}
          className="flex items-center gap-2 shrink-0"
        >
          <Download className="w-4 h-4" />
          {isExporting ? 'Exporting...' : 'Export CSV'}
        </Button>
      </div>

      {/* Filters */}
      <div className="p-4 bg-surface border border-border rounded-2xl space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const isActive = category === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id)
                  setPage(1)
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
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

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
          <div className="relative md:col-span-2 xl:col-span-5 min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input
              type="text"
              placeholder="Search trip code, driver, actor, client, reason..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9 h-10 text-xs bg-page"
            />
          </div>

          <select
            aria-label="Filter by event type"
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value as '' | TripActivityEventType)
              setPage(1)
            }}
            className="w-full min-w-0 xl:col-span-3 h-10 px-3 rounded-xl border border-border bg-page text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0 xl:col-span-4">
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              className="w-full min-w-0 h-10 px-2.5 rounded-xl border border-border bg-page text-xs text-text"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              className="w-full min-w-0 h-10 px-2.5 rounded-xl border border-border bg-page text-xs text-text"
            />
          </div>
        </div>
      </div>

      {isError ? (
        <div className="p-6 rounded-2xl border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-center justify-between">
          <div>
            <p className="font-semibold">Unable to load trip logs</p>
            <p className="mt-0.5">{error instanceof Error ? error.message : 'Unknown error'}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <TripLogsTable logs={logs} isLoading={isLoading} onSelectTrip={handleSelectTrip} />
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-text-muted px-1">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!pagination.hasPreviousPage}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!pagination.hasNextPage}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <TripDetailDrawer
        trip={selectedTrip}
        isOpen={Boolean(selectedTrip)}
        initialTab="logs"
        onClose={() => setSelectedTrip(null)}
        onAssignDriver={(trip) => {
          setSelectedTrip(null)
          setAssigningTrip(trip)
        }}
      />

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
