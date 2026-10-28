import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { apiClient } from './api/apiClient';
import type { ScheduledDeparture } from '../components/dashboard/ScheduleCard';
import type { ActiveJourneyItem } from '../components/dashboard/ActiveJourneysSection';
import type { TransportRequest } from '../components/dashboard/RequestsTable';

/**
 * Shape returned by GET /api/v1/company/badge-counts
 */
export interface DashboardCountsData {
  fleetCount: number;
  pendingRequestsCount: number;
  activeTripsCount: number;
  totalRequestsCount?: number;
}

export interface DashboardCountsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: DashboardCountsData;
  meta?: {
    timestamp: string;
  };
}

/**
 * Section interfaces for GET /api/v1/company/dashboard/overview
 */
export interface ScheduledDeparturesSection {
  date: string;
  count: number;
  limit: number;
  items: ScheduledDeparture[];
}

export interface ActiveJourneysSectionData {
  count: number;
  limit: number;
  items: ActiveJourneyItem[];
}

export interface RecentTransportRequestsSection {
  count: number;
  limit: number;
  items: TransportRequest[];
}

export interface DashboardOverviewData {
  scheduledDepartures: ScheduledDeparturesSection;
  activeJourneys: ActiveJourneysSectionData;
  recentTransportRequests: RecentTransportRequestsSection;
}

export interface DashboardOverviewResponse {
  success: boolean;
  statusCode?: number;
  message?: string;
  data: DashboardOverviewData;
  timestamp?: string;
}

/**
 * Bucket shape returned by GET /api/v1/company/dashboard/analytics
 * spending and avgCostPerTrip are two-decimal strings (e.g. "0.00")
 */
export interface DashboardAnalyticsBucket {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  spending: string;
  tripsScheduled: number;
  tripsCompleted: number;
  avgCostPerTrip: string;
}

/**
 * Data shapes for GET /api/v1/company/dashboard/analytics
 */
export interface DashboardAnalyticsPoint {
  label: string;
  fullDate?: string;
  spending: number;
  tripsScheduled: number;
  tripsCompleted: number;
  avgCostPerTrip: number;
}

export interface DashboardAnalyticsSummary {
  totalSpending: number;
  totalTripsScheduled: number;
  totalTripsCompleted: number;
  averageCostPerTrip: number;
  trendPercentage: number;
  isTrendPositive: boolean;
  peakPeriod: {
    label: string;
    amount: number;
  };
}

export interface DashboardAnalyticsData {
  period: 'day' | 'week' | 'month' | 'year' | string;
  date?: string;
  buckets?: DashboardAnalyticsBucket[];
  timezone?: string;
  currency?: string;
  range?: {
    start: string;
    end: string;
  };
  points?: DashboardAnalyticsPoint[];
  summary?: DashboardAnalyticsSummary;
}

export interface DashboardAnalyticsResponse {
  success: boolean;
  statusCode?: number;
  message?: string;
  data: DashboardAnalyticsData;
  meta?: {
    timestamp: string;
  };
  timestamp?: string;
}

/**
 * Fetch sidebar nav badge counts.
 * GET /api/v1/company/badge-counts
 */
export async function getDashboardCountsApi(
  customToken?: string
): Promise<DashboardCountsResponse> {
  return apiClient.get<DashboardCountsResponse>(API_ENDPOINTS.DASHBOARD.COUNTS, {
    requiresAuth: true,
    headers: customToken ? { Authorization: `Bearer ${customToken}` } : undefined,
  });
}

/**
 * Fetch B2B Dashboard Operational Overview.
 * GET /api/v1/company/dashboard/overview
 * Conforms to Dependency Inversion Principle (DIP) via ApiClient abstraction.
 */
export async function getDashboardOverviewApi(
  params?: {
    scheduledLimit?: number;
    activeLimit?: number;
    recentRequestLimit?: number;
  },
  customToken?: string,
  signal?: AbortSignal
): Promise<DashboardOverviewResponse> {
  return apiClient.get<DashboardOverviewResponse>(API_ENDPOINTS.DASHBOARD.OVERVIEW, {
    requiresAuth: true,
    params,
    signal,
    headers: customToken ? { Authorization: `Bearer ${customToken}` } : undefined,
  });
}

/**
 * Fetch B2B Dashboard Analytics (Spending & Trip Volume Curves).
 * GET /api/v1/company/dashboard/analytics?period=:period&date=:date
 */
export async function getDashboardAnalyticsApi(
  period: string,
  date?: string,
  customToken?: string,
  signal?: AbortSignal
): Promise<DashboardAnalyticsResponse> {
  const queryParams: Record<string, string> = { period };
  if (date) {
    queryParams.date = date;
  }

  return apiClient.get<DashboardAnalyticsResponse>(API_ENDPOINTS.DASHBOARD.ANALYTICS, {
    requiresAuth: true,
    params: queryParams,
    signal,
    headers: customToken ? { Authorization: `Bearer ${customToken}` } : undefined,
  });
}
