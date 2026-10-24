import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { apiClient } from './api/apiClient';

/**
 * Shape returned by GET /api/v1/company/dashboard/counts
 *
 * The backend should return the total number of:
 * - pendingRequests  → "My Requests" badge (RECEIVED + ACCEPTED)
 * - activeTrips      → "Active Trips" badge
 * - fleetCount       → "Fleet & Vehicles" badge
 */
export interface DashboardCountsData {
  pendingRequestsCount: number;
  activeTripsCount: number;
  fleetCount: number;
}

export interface DashboardCountsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: DashboardCountsData;
}

/**
 * Fetch sidebar nav badge counts.
 * GET /api/v1/company/dashboard/counts
 * Conforms to Dependency Inversion Principle (DIP) via ApiClient abstraction.
 */
export async function getDashboardCountsApi(
  customToken?: string
): Promise<DashboardCountsResponse> {
  return apiClient.get<DashboardCountsResponse>(API_ENDPOINTS.DASHBOARD.COUNTS, {
    requiresAuth: true,
    headers: customToken ? { Authorization: `Bearer ${customToken}` } : undefined,
  });
}
