import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '../Api/ReportsApi'
import type {
  RevenueSummaryQueryParams,
  BillingIssuesQueryParams,
  DriverDelaysQueryParams,
  ClientPerformanceQueryParams,
  DriverPayoutQueryParams,
  DateRangeFilter,
  OrdersSummaryQueryParams,
  DriverWorkActivityQueryParams,
} from '../Types'

export const reportKeys = {
  all: ['admin-reports'] as const,
  revenueSummary: (params?: RevenueSummaryQueryParams) => [...reportKeys.all, 'revenue-summary', params] as const,
  billingIssues: (params?: BillingIssuesQueryParams) => [...reportKeys.all, 'billing-issues', params] as const,
  driverDelays: (params?: DriverDelaysQueryParams) => [...reportKeys.all, 'driver-delays', params] as const,
  clientPerformance: (params?: ClientPerformanceQueryParams) => [...reportKeys.all, 'client-performance', params] as const,
  driverPayouts: (params?: DriverPayoutQueryParams) => [...reportKeys.all, 'driver-payouts', params] as const,
  driverPayoutTrips: (driverId: string, params?: DateRangeFilter) =>
    [...reportKeys.all, 'driver-payout-trips', driverId, params] as const,
  tripsSummary: (params?: { date?: string; startDate?: string; endDate?: string }) =>
    [...reportKeys.all, 'trips-summary', params] as const,
  ordersSummary: (params?: OrdersSummaryQueryParams) => [...reportKeys.all, 'orders-summary', params] as const,
  driverWorkActivity: (params?: DriverWorkActivityQueryParams) => [...reportKeys.all, 'driver-work-activity', params] as const,
}

export function useRevenueSummaryReport(
  params?: RevenueSummaryQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.revenueSummary(params),
    queryFn: () => reportsApi.getRevenueSummary(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useBillingIssuesReport(
  params?: BillingIssuesQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.billingIssues(params),
    queryFn: () => reportsApi.getBillingIssues(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useDriverDelaysReport(
  params?: DriverDelaysQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.driverDelays(params),
    queryFn: () => reportsApi.getDriverDelays(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useClientPerformanceReport(
  params?: ClientPerformanceQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.clientPerformance(params),
    queryFn: () => reportsApi.getClientPerformance(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useDriverPayoutsReport(
  params?: DriverPayoutQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.driverPayouts(params),
    queryFn: () => reportsApi.getDriverPayouts(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useDriverPayoutTripsReport(
  driverId: string | null,
  params?: DateRangeFilter
) {
  return useQuery({
    queryKey: reportKeys.driverPayoutTrips(driverId ?? '', params),
    queryFn: () => reportsApi.getDriverPayoutTrips(driverId!, params),
    staleTime: 60 * 1000,
    enabled: Boolean(driverId),
  })
}

export function useTripsSummaryReport(
  params?: { date?: string; startDate?: string; endDate?: string },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.tripsSummary(params),
    queryFn: () => reportsApi.getTripsSummary(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useOrdersSummaryReport(
  params?: OrdersSummaryQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.ordersSummary(params),
    queryFn: () => reportsApi.getOrdersSummary(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

export function useDriverWorkActivityReport(
  params?: DriverWorkActivityQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: reportKeys.driverWorkActivity(params),
    queryFn: () => reportsApi.getDriverWorkActivity(params),
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  })
}

