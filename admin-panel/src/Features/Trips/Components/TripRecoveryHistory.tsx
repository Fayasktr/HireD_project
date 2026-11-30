import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Alert } from '@/Components/Ui/Alert'
import { tripsApi } from '../Api/TripsApi'
import type { RecoveryAttempt } from '../Api/TripsApi'

function attemptsFrom(root: RecoveryAttempt): RecoveryAttempt[] {
  return [root, ...root.childRescueTrips.flatMap(attemptsFrom)]
}

export function TripRecoveryHistory({ orderId, tripId }: { orderId: string; tripId: string }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['order-recovery-history', orderId],
    queryFn: () => tripsApi.getRecoveryHistory(orderId),
  })
  if (isPending) return <p className="text-sm text-text-muted">Loading trip attempts…</p>
  if (isError) return <Alert variant="error">Could not load trip attempts.</Alert>
  if (!data.rootTrip) return null
  const attempts = attemptsFrom(data.rootTrip)
  if (attempts.length < 2) return null

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Trip attempts · {data.orderCode}</h2>
      <ol className="mt-2 space-y-2 text-sm">
        {attempts.map((attempt) => (
          <li key={attempt.tripId} className="flex gap-2">
            {attempt.tripId === tripId
              ? <span className="font-medium">{attempt.tripCode}</span>
              : <Link to={`/trips/${attempt.tripId}`} className="font-medium text-primary underline">{attempt.tripCode}</Link>}
            <span className="text-text-muted">{attempt.status.replaceAll('_', ' ').toLowerCase()}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
