import type { TripCategoryConfig } from '@/constants/tripCategories';

export type RequestStatus =
  | 'ALL'
  | 'RECEIVED'
  | 'HELD_FOR_CREDIT_APPROVAL'
  | 'ACCEPTED'
  | 'DRIVER_ASSIGNED'
  | 'ONGOING'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'PENDING_REVIEW'
  | 'IN_PROGRESS'
  | 'DRAFT';

export interface JourneyStop {
  label: string; // "ORIGIN" or "BASE LOCATION" or "DESTINATION"
  address: string;
  time?: string;
  tag?: string;
  subBadge?: string;
}

export interface PassengerInfo {
  name: string;
  designation?: string;
  phone: string;
  email?: string;
  company?: string;
  badge?: string; // "VIP Executive"
}

export interface VehicleInfo {
  name: string;
  tier: string;
  plateNumber?: string;
  color?: string;
}

export interface DriverInfo {
  name: string;
  rating?: number;
  vehicleText: string;
  phone: string;
  avatarUrl?: string;
  languages?: string;
}

export interface TimelineEvent {
  title: string;
  timestamp?: string;
  status: 'completed' | 'in_progress' | 'pending' | 'cancelled' | 'rejected';
  description?: string;
}

export interface TransportationRequestItem {
  id: string;
  refCode: string;
  tripType: string;
  tripTypeDisplay: string;
  scheduledDateLabel: string;
  scheduledTripDate?: string;
  timingLabel: 'SCHEDULED PICKUP' | 'REQUESTED TIMING';
  timingBadge?: {
    type: 'pickup_soon' | 'countdown' | 'expired' | 'upcoming';
    text: string;
    subtext?: string;
  };
  origin: JourneyStop;
  destination: JourneyStop;
  passenger?: PassengerInfo;
  vehicle: VehicleInfo;
  status: RequestStatus;
  statusDisplay: string;
  statusColor: 'blue' | 'amber' | 'green' | 'rose' | 'slate' | 'indigo' | 'purple' | 'teal';
  billingCode?: string;
  metaText?: string;
  assignedDriver?: DriverInfo;
  matchingNotice?: {
    title: string;
    desc: string;
  };
  rejectionNotice?: {
    title: string;
    desc: string;
  };
  lifecycleTimeline: TimelineEvent[];
  journeyDetails: {
    pickupFullAddress: string;
    pickupTime: string;
    pickupLatitude?: number;
    pickupLongitude?: number;
    dropFullAddress: string;
    dropTime: string;
    dropLatitude?: number;
    dropLongitude?: number;
    routeStats: string;
    etaBadge: string;
  };
  requestedBy: string;
  createdOn: string;
  businessPurpose: string;
  categoryMeta?: TripCategoryConfig;
  rawApiData?: any;
  tripAmount?: number;
  estimatedAmount?: number;
  totalExpenses?: number;
  totalAmount?: number;
  expenses?: Array<{
    id?: string;
    type?: string;
    amount: number | string;
    description?: string | null;
    status?: string;
    approvedAmount?: number | null;
    rejectionReason?: string | null;
    reviewedAt?: string | null;
    createdAt?: string;
  }>;
}
