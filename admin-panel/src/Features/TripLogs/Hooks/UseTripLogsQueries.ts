import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { tripLogsApi } from '../Api/TripLogsApi'
import type { TripLogsQueryParams } from '../Types'

export const TRIP_LOGS_QUERY_KEYS = {
  all: ['trip-logs'] as const,
  list: (params?: TripLogsQueryParams) => [...TRIP_LOGS_QUERY_KEYS.all, 'list', params] as const,
  timeline: (tripId: string) => [...TRIP_LOGS_QUERY_KEYS.all, 'timeline', tripId] as const,
}

export function useResolvedTripLogsRegionId(explicitRegionId?: string): string | undefined {
  const { activeRegions, availableRegions } = useActiveRegions()
  const { data: regionsData } = useRegionsQuery({ isActive: true, limit: 100 })

  return useMemo(() => {
    if (explicitRegionId) return explicitRegionId
    if (activeRegions.length === 1 && activeRegions.length < availableRegions.length) {
      const singleName = activeRegions[0].toLowerCase()
      const found = regionsData?.items?.find(
        (r) => r.name.toLowerCase() === singleName || r.id === activeRegions[0],
      )
      if (found) return found.id
    }
    return undefined
  }, [explicitRegionId, activeRegions, availableRegions, regionsData?.items])
}

export function useTripLogsList(params?: TripLogsQueryParams) {
  const effectiveRegionId = useResolvedTripLogsRegionId(params?.regionId)

  const effectiveParams = useMemo<TripLogsQueryParams>(
    () => ({
      ...params,
      ...(effectiveRegionId ? { regionId: effectiveRegionId } : {}),
    }),
    [params, effectiveRegionId],
  )

  return useQuery({
    queryKey: TRIP_LOGS_QUERY_KEYS.list(effectiveParams),
    queryFn: () => tripLogsApi.getTripLogs(effectiveParams),
    staleTime: 30_000,
  })
}

export function useTripTimeline(tripId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: TRIP_LOGS_QUERY_KEYS.timeline(tripId || ''),
    queryFn: () => tripLogsApi.getTripTimeline(tripId!),
    enabled: Boolean(tripId) && enabled,
    staleTime: 15_000,
  })
}
