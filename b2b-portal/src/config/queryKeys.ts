/**
 * Canonical React Query Keys Factory (Single Responsibility & Open-Closed Principle)
 * Centralizes query keys to prevent magic strings, prevent cross-feature cache collisions,
 * and ensure type-safe, scoped cache invalidation across the b2b-portal.
 */
import type { GetVehiclesQueryParams } from '../services/vehicleService';

export const QUERY_KEYS = {
  vehicles: {
    all: ['companyVehicles'] as const,
    /** Root prefix for vehicle search & filter queries */
    searchRoot: ['companyVehicles', 'search'] as const,
    /** Scoped query key for a specific search, filter, and pagination parameter set */
    search: (params?: GetVehiclesQueryParams, token?: string | null) =>
      ['companyVehicles', 'search', params, token] as const,
    /** Query key for dropdowns or unpaginated vehicle lists */
    dropdown: (token?: string | null) => ['companyVehicles', 'dropdown', token] as const,
    /** Single vehicle detail */
    byId: (id: string) => ['companyVehicles', 'detail', id] as const,
  },
  profile: {
    all: ['companyProfile'] as const,
    byToken: (token?: string | null) => ['companyProfile', token] as const,
  },
  drafts: {
    all: ['draftTripRequests'] as const,
    byToken: (token?: string | null) => ['draftTripRequests', token] as const,
  },
  activeTrips: {
    all: ['activeTrips'] as const,
    byToken: (token?: string | null) => ['activeTrips', token] as const,
  },
  analytics: {
    spendingRoot: ['analytics', 'spending'] as const,
    spending: (timeframe: string, token?: string | null) =>
      ['analytics', 'spending', timeframe, token] as const,
  },
  dashboard: {
    counts: (token?: string | null) => ['dashboardCounts', token] as const,
    overview: (token?: string | null) => ['companyDashboard', 'overview', token] as const,
    analytics: (period: string, date?: string, token?: string | null) =>
      ['companyDashboard', 'analytics', period, date, token] as const,
  },
  rateCard: {
    chart: (token?: string | null) => ['companyRateCard', 'chart', token] as const,
    estimate: (
      routeKey:
        | number
        | { pickupLat: number; pickupLng: number; dropLat: number; dropLng: number },
      token?: string | null
    ) => ['companyRateCard', 'estimate', routeKey, token] as const,
    creditStatusRoot: ['companyRateCard', 'creditStatus'] as const,
    creditStatus: (token?: string | null) => ['companyRateCard', 'creditStatus', token] as const,
  },
  notifications: {
    root: ['companyNotifications'] as const,
    list: (filter: 'all' | 'unread', token?: string | null) =>
      ['companyNotifications', filter, token] as const,
  },
  transactions: {
    root: ['companyTransactions'] as const,
    list: (filters: Record<string, unknown>, token?: string | null) =>
      ['companyTransactions', filters, token] as const,
  },
} as const;
