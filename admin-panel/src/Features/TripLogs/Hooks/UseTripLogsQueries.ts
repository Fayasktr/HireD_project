import { useQuery } from '@tanstack/react-query'
import { tripLogsApi } from '../Api/TripLogsApi'

export const TRIP_LOGS_QUERY_KEYS = {
  all: ['trip-logs'] as const,
  timeline: (tripId: string) => [...TRIP_LOGS_QUERY_KEYS.all, 'timeline', tripId] as const,
}

export function useTripTimeline(tripId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: TRIP_LOGS_QUERY_KEYS.timeline(tripId || ''),
    queryFn: () => tripLogsApi.getTripTimeline(tripId!),
    enabled: Boolean(tripId) && enabled,
    staleTime: 15_000,
  })
}
