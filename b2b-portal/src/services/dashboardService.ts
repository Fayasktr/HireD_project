import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { tokenStorage } from './tokenStorage';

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
 */
export async function getDashboardCountsApi(
  customToken?: string
): Promise<DashboardCountsResponse> {
  const token = customToken || tokenStorage.getAccessToken();
  if (!token) {
    throw new Error('Authentication session required.');
  }

  const response = await fetch(API_ENDPOINTS.DASHBOARD.COUNTS, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const isJson = (response.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await response.json().catch(() => ({})) : {};

  if (!response.ok || data.success === false) {
    const msg =
      (data?.error?.message as string) ||
      (data?.message as string) ||
      'Failed to fetch dashboard counts.';
    throw new Error(msg);
  }

  return data as DashboardCountsResponse;
}
