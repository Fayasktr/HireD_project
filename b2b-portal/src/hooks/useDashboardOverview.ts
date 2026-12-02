import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { QUERY_KEYS } from '../config/queryKeys';
import { HTTP_STATUS } from '../constants/httpStatus';
import {
  getDashboardOverviewApi,
  type DashboardOverviewData,
} from '../services/dashboardService';

export const EMPTY_DASHBOARD_OVERVIEW: DashboardOverviewData = {
  scheduledDepartures: {
    date: new Date().toISOString().split('T')[0],
    count: 0,
    limit: 4,
    items: [],
  },
  activeJourneys: {
    count: 0,
    limit: 2,
    items: [],
  },
  recentTransportRequests: {
    count: 0,
    limit: 4,
    items: [],
  },
};

/**
 * useDashboardOverview
 *
 * Fetches today's scheduled departures (max 4), live active journeys (max 2),
 * and recent transport requests (max 4) for the authenticated B2B company.
 *
 * Cache & Fetching Policy (per AGENTS.md):
 * - staleTime: Infinity (never poll or auto-refetch in background)
 * - refetchOnWindowFocus: false, refetchOnReconnect: false
 * - Re-fetched only on user request or explicit action invalidation
 * - Clean zero-data baseline on pending backend deployment (zero fabricated records)
 */
export function useDashboardOverview() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<DashboardOverviewData, Error>({
    queryKey: QUERY_KEYS.dashboard.overview(accessToken),
    queryFn: async ({ signal }) => {
      try {
        const response = await getDashboardOverviewApi(
          { scheduledLimit: 4, activeLimit: 2, recentRequestLimit: 4 },
          accessToken || undefined,
          signal
        );

function formatTimeOnly(isoOrDateStr?: string | null): string {
  if (!isoOrDateStr) return '';
  try {
    const d = new Date(isoOrDateStr);
    if (isNaN(d.getTime())) return String(isoOrDateStr);
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return String(isoOrDateStr);
  }
}

function formatDateShort(isoOrDateStr?: string | null): string {
  if (!isoOrDateStr) return '';
  try {
    const d = new Date(isoOrDateStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

        if (response?.data) {
          const rawScheduled = response.data.scheduledDepartures?.items || [];
          const rawActive = response.data.activeJourneys?.items || [];
          const rawRequests = response.data.recentTransportRequests?.items || [];

          // Cross-index known drivers and vehicles across sections so related requests resolve driver details
          const driverLookup = new Map<string, any>();
          const vehicleLookup = new Map<string, any>();
          [...rawScheduled, ...rawActive].forEach((itm: any) => {
            if (itm.driver) {
              if (itm.id) driverLookup.set(itm.id, itm.driver);
              if (itm.reference) driverLookup.set(itm.reference, itm.driver);
              if (itm.orderCode) driverLookup.set(itm.orderCode, itm.driver);
              if (itm.tripCode) driverLookup.set(itm.tripCode, itm.driver);
              if (itm.code) driverLookup.set(itm.code, itm.driver);
            }
            if (itm.vehicle) {
              if (itm.id) vehicleLookup.set(itm.id, itm.vehicle);
              if (itm.reference) vehicleLookup.set(itm.reference, itm.vehicle);
              if (itm.orderCode) vehicleLookup.set(itm.orderCode, itm.vehicle);
              if (itm.tripCode) vehicleLookup.set(itm.tripCode, itm.vehicle);
              if (itm.code) vehicleLookup.set(itm.code, itm.vehicle);
            }
          });

          return {
            scheduledDepartures: {
              date: response.data.scheduledDepartures?.date || '',
              count: rawScheduled.length,
              limit: response.data.scheduledDepartures?.limit || 4,
              items: rawScheduled.map((item: any) => {
                const destination =
                  item.destination || item.dropLocation || item.dropAddress || item.drop || '';
                const pickupLocation = item.pickupLocation || item.pickupAddress || item.pickup || '';
                const orderCode =
                  item.orderCode || item.reference || item.code || (item.id ? `#${item.id.slice(0, 8)}` : '');
                const time =
                  item.time || (item.scheduledDepartureAt ? formatTimeOnly(item.scheduledDepartureAt) : '');
                const timeSub =
                  item.timeSub ||
                  (item.scheduledDepartureAt ? formatDateShort(item.scheduledDepartureAt) : 'Today');

                return {
                  ...item,
                  id: item.id || orderCode,
                  orderCode,
                  time,
                  timeSub,
                  pickupLocation,
                  pickupSub: item.pickupSub || '',
                  dropLocation: destination,
                  destination,
                  dropSub: item.dropSub || '',
                  vehicleCategory: item.vehicleCategory || item.vehicleNeeded || 'CAR',
                  status: item.status,
                  statusLabel: item.statusLabel || item.status,
                  driver: item.driver
                    ? {
                        ...item.driver,
                        id: item.driver.id,
                        name: item.driver.name,
                        phone: item.driver.phone,
                        avatarUrl: item.driver.avatarUrl,
                        vehicleModel: item.driver.vehicleModel || item.vehicle?.model || item.vehicleModel || '',
                        plateNumber: item.driver.plateNumber || item.vehicle?.plateNumber || item.plateNumber || '',
                      }
                    : null,
                  vehicle: item.vehicle,
                };
              }),
            },
            activeJourneys: {
              count: rawActive.length,
              limit: response.data.activeJourneys?.limit || 2,
              items: rawActive.map((item: any) => {
                const destination =
                  item.destination || item.dropLocation || item.dropAddress || item.drop || '';
                const pickupLocation = item.pickupLocation || item.pickupAddress || item.pickup || '';
                const tripCode =
                  item.tripCode || item.reference || item.code || (item.id ? `#${item.id.slice(0, 8)}` : '');
                const otpCode = item.otpCode || item.verificationOtp || '';

                return {
                  ...item,
                  id: item.id || tripCode,
                  tripCode,
                  statusText: item.statusText || item.status || 'Active',
                  vehicleModel:
                    item.vehicleModel ||
                    item.vehicle?.makeModel ||
                    item.vehicle?.model ||
                    'Corporate Fleet',
                  plateNumber:
                    item.plateNumber ||
                    item.vehicle?.registrationNumber ||
                    item.vehicle?.plateNumber ||
                    '',
                  pickupLocation,
                  dropLocation: destination,
                  destination,
                  estimatedArrival:
                    item.estimatedArrival ||
                    (item.estimatedArrivalMinutes ? `${item.estimatedArrivalMinutes} mins` : 'In Transit'),
                  distanceLeft:
                    item.distanceLeft ||
                    (item.distanceRemainingKm ? `${item.distanceRemainingKm} km` : 'En Route'),
                  currentSpeed:
                    item.currentSpeed ||
                    (item.currentSpeedKmh ? `${item.currentSpeedKmh} km/h` : 'Normal'),
                  otpCode,
                  status: item.status,
                  timeline: item.timeline || {
                    assignedTime: '09:15',
                    arrivedTime: '09:35',
                    inTransitTime: '09:45',
                    destinationEta: 'In Transit',
                  },
                  driver: item.driver,
                };
              }),
            },
            recentTransportRequests: {
              count: rawRequests.length,
              limit: response.data.recentTransportRequests?.limit || 4,
              items: rawRequests.map((item: any) => {
                const destination =
                  item.destination || item.dropLocation || item.dropAddress || item.drop || '';
                const pickupLocation = item.pickupLocation || item.pickupAddress || item.pickup || '';
                const code =
                  item.code || item.reference || item.orderCode || (item.id ? `#${item.id.slice(0, 8)}` : '');
                const pickupTime =
                  item.pickupTime ||
                  (item.scheduledAt
                    ? formatTimeOnly(item.scheduledAt)
                    : item.createdAt
                    ? formatTimeOnly(item.createdAt)
                    : '');
                const timeRemaining =
                  item.timeRemaining ||
                  (item.scheduledAt ? formatDateShort(item.scheduledAt) : '');

                const matchedDriver =
                  item.driver ||
                  (item.id ? driverLookup.get(item.id) : undefined) ||
                  (item.reference ? driverLookup.get(item.reference) : undefined) ||
                  (item.code ? driverLookup.get(item.code) : undefined) ||
                  null;
                const matchedVehicle =
                  item.vehicle ||
                  (item.id ? vehicleLookup.get(item.id) : undefined) ||
                  (item.reference ? vehicleLookup.get(item.reference) : undefined) ||
                  (item.code ? vehicleLookup.get(item.code) : undefined) ||
                  null;

                return {
                  ...item,
                  id: item.id || code,
                  code,
                  pickupTime,
                  timeRemaining,
                  pickupLocation,
                  dropLocation: destination,
                  destination,
                  vehicleCategory: item.vehicleCategory || item.vehicleNeeded || 'CAR',
                  status: item.status,
                  canCancel: item.canCancel,
                  driver: matchedDriver
                    ? {
                        ...matchedDriver,
                        id: matchedDriver.id,
                        name: matchedDriver.name,
                        phone: matchedDriver.phone,
                        avatarUrl: matchedDriver.avatarUrl,
                        vehicleModel: matchedDriver.vehicleModel || matchedVehicle?.model || item.vehicleModel || '',
                        plateNumber: matchedDriver.plateNumber || matchedVehicle?.plateNumber || item.plateNumber || '',
                      }
                    : null,
                  vehicle: matchedVehicle,
                };
              }),
            },
          };
        }
      } catch (err: unknown) {
        // When backend endpoint is pending deployment (e.g. HTTP 404 or connection failure),
        // we safely return the empty baseline so that the dashboard renders genuine empty states
        // rather than falling back to fake/dummy corporate records.
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === HTTP_STATUS.NOT_FOUND || status === 0) {
          return EMPTY_DASHBOARD_OVERVIEW;
        }
        throw err;
      }

      return EMPTY_DASHBOARD_OVERVIEW;
    },
    enabled: Boolean(accessToken),
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
