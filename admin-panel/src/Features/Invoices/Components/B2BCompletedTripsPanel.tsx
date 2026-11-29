import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Truck } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { useTripsList } from '@/Features/Trips/Hooks/UseTripQueries'
import { TRIPS } from '@/Lib/Constants'

export function B2BCompletedTripsPanel() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const limit = 20

  const { data, isLoading, isError, refetch } = useTripsList({
    status: 'COMPLETED',
    entityType: 'B2B',
    includeCompleted: true,
    page,
    limit,
  })

  const trips = data?.data ?? []
  const total = data?.total ?? trips.length
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xs">
      <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-text flex items-center gap-2">
            <Truck className="w-4 h-4 text-primary" />
            Completed B2B Trips
          </h2>
          <p className="text-xs text-text-muted mt-0.5">
            Verify trip amounts, odometer readings, GPS distance, and proofs before or after statement generation.
          </p>
        </div>
        <span className="text-xs font-medium text-text-muted">
          {total} trips
        </span>
      </div>

      {isLoading ? (
        <div className="p-5 space-y-3" role="status" aria-busy="true" aria-label="Loading completed B2B trips">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 bg-page rounded-xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-8 text-center space-y-3">
          <p className="text-xs text-rose-600 font-medium">Unable to load completed B2B trips.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : trips.length === 0 ? (
        <div className="p-10 text-center text-xs text-text-muted" role="status">
          No completed B2B trips found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-page/60 text-[10px] font-semibold text-text-muted uppercase">
                <th className="py-3 px-4">Trip Code</th>
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Odometer</th>
                <th className="py-3 px-4">Trip Amount</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {trips.map((trip) => {
                const startOdo = trip.startOdometerReading ?? trip.evidence?.startOdometerReading
                const endOdo = trip.endOdometerReading ?? trip.evidence?.endOdometerReading
                const distanceKm =
                  trip.evidence?.odometerDistanceKm ??
                  (startOdo != null && endOdo != null ? Number((endOdo - startOdo).toFixed(1)) : null)

                return (
                  <tr key={trip.id} className="hover:bg-page/40">
                    <td className="py-3 px-4 font-mono font-bold text-primary">
                      {trip.tripCode || trip.id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4 font-medium text-text">
                      {trip.clientName || 'Corporate Partner'}
                    </td>
                    <td className="py-3 px-4 text-text-muted">
                      {trip.driverName || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-text-muted">
                      {distanceKm != null
                        ? `${distanceKm} km`
                        : startOdo != null
                          ? `${startOdo.toLocaleString()} → ${endOdo != null ? endOdo.toLocaleString() : '—'} km`
                          : '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-text">
                      {trip.tripAmount != null ? `₹${Number(trip.tripAmount).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`${TRIPS}/${trip.id}`)}
                        className="text-xs h-7 px-2.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="px-5 py-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
