import { OrderStatus, TripStatus } from '@prisma/client';

export interface CompanyBadgeCounts {
  fleetCount: number;
  pendingRequestsCount: number;
  activeTripsCount: number;
  totalRequestsCount: number;
}

export interface CompanyDashboardLimits {
  scheduledLimit: number;
  activeLimit: number;
  recentRequestLimit: number;
}

export interface ScheduledDepartureItem {
  id: string;
  amount: number | null;
  reference: string;
  scheduledDepartureAt: string;
  pickupLocation: string | null;
  pickupSub: string | null;
  destination: string | null;
  dropSub: string | null;
  vehicleCategory: string | null;
  status: OrderStatus;
  statusLabel: string;
  driver: {
    id: string;
    name: string;
    phone: string;
    avatarUrl: string | null;
    vehicleModel: string | null;
    plateNumber: string | null;
  } | null;
  vehicle: {
    id: string;
    model: string;
    plateNumber: string;
    category: string;
  } | null;
}

export interface ActiveJourneyItem {
  id: string;
  amount: number | null;
  orderId: string;
  reference: string;
  startedAt: string | null;
  status: TripStatus;
  statusText: string;
  pickupLocation: string | null;
  destination: string | null;
  estimatedArrivalMinutes: number | null;
  distanceRemainingKm: number | null;
  currentSpeedKmh: number | null;
  verificationOtp: string | null;
  timeline: {
    assignedAt: string | null;
    arrivedAt: string | null;
    startedAt: string | null;
    destinationEta: string | null;
  };
  driver: {
    id: string;
    name: string;
    phone: string;
    rating: number | null;
    completedTrips: number;
    avatarUrl: string | null;
  };
  vehicle: { model: string; plateNumber: string } | null;
}

export interface RecentTransportRequestItem {
  id: string;
  amount: number | null;
  reference: string;
  createdAt: string;
  scheduledAt: string | null;
  pickupLocation: string | null;
  destination: string | null;
  vehicleCategory: string | null;
  driverName: string | null;
  driverProfileImageUrl: string | null;
  vehicleName: string | null;
  status: OrderStatus;
  canCancel: boolean;
}

export interface CompanyDashboardOverview {
  scheduledDepartures: {
    date: string;
    count: number;
    limit: number;
    items: ScheduledDepartureItem[];
  };
  activeJourneys: { count: number; limit: number; items: ActiveJourneyItem[] };
  recentTransportRequests: {
    count: number;
    limit: number;
    items: RecentTransportRequestItem[];
  };
}

export type DashboardAnalyticsPeriod = 'day' | 'week' | 'month' | 'year';

export interface DashboardAnalyticsBucket {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  spending: string;
  completedTripAmount: string;
  expenses: string;
  tripsScheduled: number;
  tripsCompleted: number;
  avgCostPerTrip: string;
}

export interface CompanyDashboardAnalytics {
  period: DashboardAnalyticsPeriod;
  date: string;
  buckets: DashboardAnalyticsBucket[];
}
