import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DashboardApi } from '../Services/DashboardApi'
import type { DashboardTripsFilters } from '../Types'

const REFRESH_INTERVAL_MS = 60_000

export const DASHBOARD_QUERY_KEYS = {
  all: ['staff', 'dashboard'] as const,
  overview: (regionId?: string, date?: string) =>
    ['staff', 'dashboard', 'overview', regionId ?? 'all', date ?? 'today'] as const,
  alerts: (regionId?: string, date?: string) =>
    ['staff', 'dashboard', 'alerts', regionId ?? 'all', date ?? 'today'] as const,
  trips: (filters: DashboardTripsFilters) => ['staff', 'dashboard', 'trips', filters] as const,
  driverAvailability: (regionId?: string, date?: string) =>
    ['staff', 'dashboard', 'driver-availability', regionId ?? 'all', date ?? 'today'] as const,
}

export function getTodayIstDateString(): string {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  return istNow.toISOString().slice(0, 10)
}

export function useDashboardOverview(regionId?: string, date?: string) {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.overview(regionId, date),
    queryFn: () => DashboardApi.getOverview({ regionId, date }),
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useDashboardAlerts(regionId?: string, date?: string) {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.alerts(regionId, date),
    queryFn: () => DashboardApi.getAlerts({ regionId, date }),
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useDashboardTrips(filters: DashboardTripsFilters, enabled: boolean) {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.trips(filters),
    queryFn: () => DashboardApi.getTrips(filters),
    enabled,
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useDashboardDriverAvailability(
  regionId: string | undefined,
  date: string | undefined,
  enabled: boolean
) {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.driverAvailability(regionId, date),
    queryFn: () => DashboardApi.getDriverAvailability({ regionId, date }),
    enabled,
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useRefreshDashboard() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all })
}
