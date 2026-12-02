import type { TransportationRequestItem, DriverInfo, TimelineEvent, RequestStatus } from './myRequestsTypes';
import type { TripRequestData } from '@/services/tripRequestService';
import {
  TRIP_CATEGORY_META,
  parseTripCategoryFromApiData,
} from '@/constants/tripCategories';
import { ORDER_STATUS } from '@/constants/orderStatuses';
import { resolveCompanyName } from '@/utils/companyName';

export interface BuildTimelineParams {
  status: RequestStatus | string;
  rawStatus?: string;
  tripStatus?: string;
  code?: string;
  createdAt?: string;
  scheduledAt?: string;
  notes?: string | null;
  driverName?: string;
  vehicleText?: string;
  assignmentStatus?: string;
}

/**
 * Formats user-friendly driver arrival expectation based on scheduled pickup time.
 */
export function formatDriverScheduledReach(scheduledAt?: string): string {
  if (!scheduledAt) {
    return 'Driver will reach the pickup location on the scheduled date.';
  }
  const date = new Date(scheduledAt);
  if (isNaN(date.getTime())) {
    return 'Driver will reach the pickup location on the scheduled date.';
  }

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  if (isToday) {
    return `Driver will reach the pickup location on time today at ${timeStr}.`;
  }

  const dateStr = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(date);

  return `Driver will reach the pickup location on ${dateStr} at ${timeStr}.`;
}

/**
 * Builds the enterprise lifecycle timeline for a trip request.
 * Supports granular driver/trip updates via `tripStatus`:
 * - 'ASSIGNED'
 * - 'DRIVER_REACHED_PICKUP'
 * - 'ONGOING'
 * - 'DRIVER_REACHED_DESTINATION'
 * - 'ISSUE_IN_BETWEEN_TRIP'
 * - 'CLOSED'
 * - 'REASSIGNED'
 * - 'MISSED'
 * - 'CANCELLED'
 */
export function buildLifecycleTimeline(params: BuildTimelineParams): TimelineEvent[] {
  const normStatus = String(params.rawStatus || params.status || '').toUpperCase();
  const rawTripStatus = String(params.tripStatus || params.assignmentStatus || '').toUpperCase();
  const code = params.code || 'Trip Request';
  const createdDate = params.createdAt
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(params.createdAt))
    : 'Created';

  // 1. REJECTED: Show Submitted -> Rejected
  if (normStatus === ORDER_STATUS.REJECTED) {
    return [
      {
        title: 'Submitted',
        timestamp: createdDate,
        status: 'completed',
        description: `Order Code: ${code}`,
      },
      {
        title: 'Rejected',
        timestamp: 'Declined',
        status: 'rejected',
        description: params.notes || 'Capacity unavailable / Request declined by operations',
      },
    ];
  }

  // 2. CANCELLED: Show Submitted -> (Accepted if previously accepted) -> Cancelled
  if (normStatus === ORDER_STATUS.CANCELLED || rawTripStatus === ORDER_STATUS.CANCELLED) {
    const wasAssignedOrAccepted = Boolean(params.driverName || params.assignmentStatus);
    const timeline: TimelineEvent[] = [
      {
        title: 'Submitted',
        timestamp: createdDate,
        status: 'completed',
        description: `Order Code: ${code}`,
      },
    ];

    if (wasAssignedOrAccepted) {
      timeline.push({
        title: 'Accepted',
        timestamp: 'Accepted',
        status: 'completed',
        description: 'Order was accepted before cancellation',
      });
    }

    timeline.push({
      title: 'Cancelled',
      timestamp: 'Cancelled',
      status: 'cancelled',
      description: params.notes || 'Trip request was cancelled',
    });

    return timeline;
  }

  const driverLabel = params.driverName
    ? `Assigned: ${params.driverName}${params.vehicleText ? ` • ${params.vehicleText}` : ''}`
    : params.vehicleText
      ? `Allocated Vehicle: ${params.vehicleText}`
      : 'Executive driver allocated & scheduled';

  const driverVehicleLabel = driverLabel;
  const scheduledReachText = formatDriverScheduledReach(params.scheduledAt);
  const driverAssignedDesc = `${driverVehicleLabel}. ${scheduledReachText}`;

  // 3. Granular Driver & Trip Live Lifecycle Tracking via tripStatus
  if (rawTripStatus) {
    switch (rawTripStatus) {
      case 'CLOSED':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverLabel,
          },
          {
            title: 'Started',
            timestamp: 'Started',
            status: 'completed',
            description: 'Driver commenced journey with passenger',
          },
          {
            title: 'Ongoing',
            timestamp: 'Transit',
            status: 'completed',
            description: 'Transit successfully completed',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Arrived',
            status: 'completed',
            description: 'Vehicle arrived at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Closed',
            status: 'completed',
            description: 'Trip successfully finished and closed',
          },
        ];

      case 'DRIVER_REACHED_DESTINATION':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverLabel,
          },
          {
            title: 'Started',
            timestamp: 'Started',
            status: 'completed',
            description: 'Driver commenced journey from pickup',
          },
          {
            title: 'Ongoing',
            timestamp: 'Arrived',
            status: 'completed',
            description: 'Transit to destination completed',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Arrived',
            status: 'in_progress',
            description: 'Driver reached drop-off destination point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Awaiting final trip closure & billing',
          },
        ];

      case 'ONGOING':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverLabel,
          },
          {
            title: 'Started',
            timestamp: 'Started',
            status: 'completed',
            description: 'Driver commenced trip from pickup location',
          },
          {
            title: 'Ongoing',
            timestamp: 'In Transit',
            status: 'in_progress',
            description: 'Passenger on board, in transit to destination',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip finished & invoice reconciled',
          },
        ];

      case 'DRIVER_REACHED_PICKUP':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverAssignedDesc,
          },
          {
            title: 'Driver Reached Pickup',
            timestamp: 'At Pickup',
            status: 'in_progress',
            description: 'Driver reached pickup location, awaiting passenger boarding',
          },
          {
            title: 'Ongoing',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Transit to destination',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip finished & invoice reconciled',
          },
        ];

      case 'ASSIGNED':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverAssignedDesc,
          },
          {
            title: 'Started',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Driver trip commencement on scheduled pickup',
          },
          {
            title: 'Ongoing',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Transit to destination',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip finished & invoice reconciled',
          },
        ];

      case 'ISSUE_IN_BETWEEN_TRIP':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverLabel,
          },
          {
            title: 'Started',
            timestamp: 'Started',
            status: 'completed',
            description: 'Driver commenced journey from pickup',
          },
          {
            title: 'Ongoing (Issue in Transit)',
            timestamp: 'Issue Reported',
            status: 'rejected',
            description: 'Issue reported during transit (e.g., breakdown/puncture). Operations in touch.',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip completion and final billing',
          },
        ];

      case 'MISSED':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Assigned',
            timestamp: 'Assigned',
            status: 'completed',
            description: driverLabel,
          },
          {
            title: 'Missed Pickup',
            timestamp: 'Missed',
            status: 'rejected',
            description: 'Driver failed to reach pickup location. Operations re-allocating fleet.',
          },
          {
            title: 'Ongoing',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Transit to destination',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip completion',
          },
        ];

      case 'REASSIGNED':
        return [
          {
            title: 'Submitted',
            timestamp: createdDate,
            status: 'completed',
            description: `Order Code: ${code}`,
          },
          {
            title: 'Accepted',
            timestamp: 'Accepted',
            status: 'completed',
            description: 'Request accepted by operations team',
          },
          {
            title: 'Driver Reassigned',
            timestamp: 'Reassigning',
            status: 'in_progress',
            description: 'Trip reassigned to new driver. Operations dispatching replacement chauffeur.',
          },
          {
            title: 'Started',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Driver trip commencement',
          },
          {
            title: 'Ongoing',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Transit to destination',
          },
          {
            title: 'Reached Destination',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Arrival at destination drop point',
          },
          {
            title: 'Completed',
            timestamp: 'Pending',
            status: 'pending',
            description: 'Trip completion',
          },
        ];

      default:
        break;
    }
  }

  // 4. Fallback status-based lifecycle when tripStatus is absent:
  const isCreditHeld = normStatus === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL;
  const isReceived =
    normStatus === ORDER_STATUS.RECEIVED ||
    normStatus === 'PENDING' ||
    normStatus === 'PENDING_REVIEW' ||
    normStatus === ORDER_STATUS.DRAFT ||
    isCreditHeld;
  const isAccepted = normStatus === ORDER_STATUS.ACCEPTED || normStatus === 'IN_PROGRESS';
  const isDriverAssigned = normStatus === ORDER_STATUS.DRIVER_ASSIGNED;
  const isOngoing = normStatus === ORDER_STATUS.ONGOING;
  const isCompleted = normStatus === ORDER_STATUS.COMPLETED;

  return [
    {
      title: 'Submitted',
      timestamp: createdDate,
      status: 'completed',
      description: `Order Code: ${code}`,
    },
    {
      title: isCreditHeld ? 'Credit Hold Review' : isReceived ? 'Under Review' : 'Accepted',
      timestamp: isCreditHeld ? 'Credit Hold' : isReceived ? 'Reviewing' : 'Accepted',
      status: isReceived ? 'in_progress' : 'completed',
      description: isCreditHeld
        ? 'Order exceeds available company credit limit and awaits Admin approval.'
        : isReceived
          ? 'Operations desk reviewing request. Order will be accepted soon.'
          : 'Request accepted by operations team',
    },
    {
      title: isReceived || isAccepted ? 'Driver Assignment' : 'Driver Assigned',
      timestamp: isReceived
        ? 'Pending'
        : isAccepted
          ? 'Assigning'
          : 'Assigned',
      status: isReceived
        ? 'pending'
        : isAccepted
          ? 'in_progress'
          : 'completed',
      description: isReceived
        ? 'Awaiting order acceptance & driver allocation'
        : isAccepted
          ? 'Driver will be assigned soon. Operations is allocating an executive chauffeur.'
          : driverAssignedDesc,
    },
    {
      title: 'Started',
      timestamp: isReceived || isAccepted || isDriverAssigned
        ? 'Pending'
        : 'Started',
      status: isReceived || isAccepted || isDriverAssigned
        ? 'pending'
        : 'completed',
      description: isReceived || isAccepted
        ? 'Driver trip commencement'
        : isDriverAssigned
          ? 'Driver trip commencement on scheduled pickup'
          : 'Driver commenced trip from pickup location',
    },
    {
      title: 'Ongoing',
      timestamp: isCompleted
        ? 'Finished'
        : isOngoing
          ? 'In Transit'
          : 'Pending',
      status: isCompleted
        ? 'completed'
        : isOngoing
          ? 'in_progress'
          : 'pending',
      description: isCompleted
        ? 'Transit successfully completed'
        : isOngoing
          ? 'Passenger on board, in transit to destination'
          : 'Live route tracking when trip begins',
    },
    {
      title: 'Reached Destination',
      timestamp: isCompleted
        ? 'Arrived'
        : 'Pending',
      status: isCompleted
        ? 'completed'
        : 'pending',
      description: isCompleted
        ? 'Vehicle arrived at destination drop point'
        : 'Arrival at destination drop point',
    },
    {
      title: 'Completed',
      timestamp: isCompleted ? 'Completed' : 'Pending',
      status: isCompleted ? 'completed' : 'pending',
      description: isCompleted
        ? 'Trip completed & receipt generated'
        : 'Pending trip completion',
    },
  ];
}

export const INITIAL_REQUESTS_MOCK: TransportationRequestItem[] = [
  {
    id: 'req-302',
    refCode: '#REQ-302',
    tripType: 'POINT_TO_POINT',
    tripTypeDisplay: 'POINT-TO-POINT',
    scheduledDateLabel: 'Today, 16:30',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'pickup_soon',
      text: '⚡ Pickup in 2 hrs',
      subtext: 'Est. duration 50m',
    },
    origin: {
      label: 'ORIGIN',
      address: 'HQ Campus, Gate 3 (Exec Reception)',
      time: '16:30',
      tag: '28.4 km • ~50 mins transit',
      subBadge: '✈ BA-118 Sync',
    },
    destination: {
      label: 'DESTINATION',
      address: 'Kempegowda International Airport, Terminal 3',
      time: 'Est. 17:20',
    },
    passenger: {
      name: 'Dr. Vikram Rao',
      designation: 'VP Product',
      phone: '+91 98450 12345',
      email: 'vikram.rao@abctech.com',
      company: 'ABC Technologies',
      badge: 'VIP Executive',
    },
    vehicle: {
      name: 'Toyota Innova',
      tier: 'Corporate SUV',
      plateNumber: 'KA 01 MJ 4920',
      color: 'Silver',
    },
    status: 'DRIVER_ASSIGNED',
    statusDisplay: 'Driver Assigned',
    statusColor: 'blue',
    billingCode: 'Billing Code: PROD-EX-24',
    assignedDriver: {
      name: 'Rajesh Kumar',
      rating: 4.9,
      vehicleText: 'KA 01 MJ 4920 • Silver Innova',
      phone: '+91 98450 11223',
      languages: 'English / Hindi / Kannada',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
    },
    requestedBy: 'Travel Desk (PRD-781)',
    createdOn: 'Mon, 19 Oct 2026, 14:05',
    businessPurpose: 'Client Airport Transfer',
    journeyDetails: {
      pickupFullAddress: 'HQ Campus, Gate 3 (Exec Reception), Bangalore, Karnataka',
      pickupTime: '16:30',
      dropFullAddress: 'Kempegowda International Airport, Terminal 3, Bengaluru',
      dropTime: '17:20',
      routeStats: '28.4 km • ~50 mins (Est.)',
      etaBadge: '7.4 km / ETA 18 mins',
    },
    lifecycleTimeline: buildLifecycleTimeline({
      status: 'DRIVER_ASSIGNED',
      code: '#REQ-302',
      driverName: 'Rajesh Kumar',
      vehicleText: 'Toyota Innova Crysta',
    }),
  },
  {
    id: 'req-305',
    refCode: '#REQ-305',
    tripType: 'FULL_DAY',
    tripTypeDisplay: 'FULL DAY • 8H SHIFT',
    scheduledDateLabel: 'Tomorrow, 08:30',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'countdown',
      text: '⏱ in 16 hrs',
      subtext: 'Dedicated Chauffeur',
    },
    origin: {
      label: 'BASE LOCATION',
      address: 'Tech Vista HQ, Building 4 Main Foyer',
      time: '08:30',
      subBadge: 'Multi-stop Client Visits (CBD Itinerary)',
    },
    destination: {
      label: 'FINAL DESTINATION',
      address: 'Central Business District (Multiple Venues)',
      time: 'Est. 17:00',
    },
    passenger: {
      name: 'Sarah Jenkins',
      designation: 'VP Enterprise Sales',
      phone: '+91 98450 67890',
      email: 'sarah.j@abctech.com',
      company: 'ABC Technologies',
      badge: 'VIP Executive',
    },
    vehicle: {
      name: 'Toyota Camry',
      tier: 'Executive Sedan',
      color: 'Pearl White',
    },
    status: 'PENDING_REVIEW',
    statusDisplay: 'Pending Review',
    statusColor: 'amber',
    metaText: 'Submitted 24 mins ago',
    matchingNotice: {
      title: 'Matching Verified Chauffeur',
      desc: 'HireD Operations Desk is pairing this request with top-rated executive drivers.',
    },
    requestedBy: 'Executive Coordination Team',
    createdOn: 'Mon, 19 Oct 2026, 15:40',
    businessPurpose: 'Full Day Client Roadshow',
    journeyDetails: {
      pickupFullAddress: 'Tech Vista HQ, Building 4 Main Foyer, Outer Ring Road, Bangalore',
      pickupTime: '08:30',
      dropFullAddress: 'Central Business District, MG Road, Bengaluru',
      dropTime: '17:00',
      routeStats: '45.0 km • 8.5 Hours Full Day Shift',
      etaBadge: 'Full Day Charter',
    },
    lifecycleTimeline: buildLifecycleTimeline({
      status: 'RECEIVED',
      code: '#REQ-305',
    }),
  },
  {
    id: 'req-399',
    refCode: '#REQ-399',
    tripType: 'POINT_TO_POINT',
    tripTypeDisplay: 'POINT-TO-POINT',
    scheduledDateLabel: 'Yesterday, 19:00',
    timingLabel: 'REQUESTED TIMING',
    timingBadge: {
      type: 'expired',
      text: '● Slot Expired',
    },
    origin: {
      label: 'ORIGIN',
      address: 'Whitefield Tech Zone (Gate 1)',
      time: '19:00',
      tag: '18.2 km route • Executive Passenger Transfer',
    },
    destination: {
      label: 'DESTINATION',
      address: 'Indiranagar 100ft Road Club',
      time: '19:45',
    },
    passenger: {
      name: 'Alex Morgan',
      designation: 'Product Lead',
      phone: '+91 98450 54321',
      email: 'alex.m@abctech.com',
      company: 'ABC Technologies',
    },
    vehicle: {
      name: 'Executive Shuttle',
      tier: '12-Seater Van',
      color: 'Deep Blue',
    },
    status: 'REJECTED',
    statusDisplay: 'Rejected',
    statusColor: 'rose',
    metaText: 'By Ops Desk',
    rejectionNotice: {
      title: 'Fleet Capacity Reached',
      desc: 'Executive Shuttle fleet fully booked during peak commute hours. Suggest alternative sedan.',
    },
    requestedBy: 'Engineering Team Admin',
    createdOn: 'Sun, 18 Oct 2026, 17:15',
    businessPurpose: 'Team Offsite Transit',
    journeyDetails: {
      pickupFullAddress: 'Whitefield Tech Zone (Gate 1), ITPL Main Rd, Bangalore',
      pickupTime: '19:00',
      dropFullAddress: 'Indiranagar 100ft Road Club, Bengaluru',
      dropTime: '19:45',
      routeStats: '18.2 km • ~45 mins transit',
      etaBadge: 'Peak Traffic Route',
    },
    lifecycleTimeline: buildLifecycleTimeline({
      status: 'REJECTED',
      code: '#REQ-399',
      notes: 'Shuttle capacity fully allocated for evening peak shift',
    }),
  },
  {
    id: 'req-298',
    refCode: '#REQ-298',
    tripType: 'AIRPORT_TRANSFER',
    tripTypeDisplay: 'AIRPORT TRANSFER',
    scheduledDateLabel: 'Mon, 21 Oct, 06:00',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'upcoming',
      text: 'Upcoming',
    },
    origin: {
      label: 'ORIGIN',
      address: 'HBA Residence, Koramangala',
      time: '06:00',
      tag: '36.1 km • ~70 mins transit',
    },
    destination: {
      label: 'DESTINATION',
      address: 'BLR Airport T1 - Departure',
      time: 'Est. 07:10',
    },
    passenger: {
      name: 'Amit Sharma',
      designation: 'Managing Director',
      phone: '+91 98450 99887',
      email: 'amit.sharma@abctech.com',
      company: 'ABC Technologies',
      badge: 'VIP Executive',
    },
    vehicle: {
      name: 'Innova Crysta',
      tier: 'Luxury SUV',
      plateNumber: 'KA 04 EA 1102',
      color: 'Gold',
    },
    status: 'DRIVER_ASSIGNED',
    statusDisplay: 'Driver Assigned',
    statusColor: 'blue',
    billingCode: 'Billing Code: PROD-EX-24',
    assignedDriver: {
      name: 'Amit Sharma',
      rating: 4.8,
      vehicleText: 'KA 04 EA 1102 • Gold Innova Crysta',
      phone: '+91 99000 00010',
      languages: 'English / Hindi',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
    },
    requestedBy: 'Managing Director Office',
    createdOn: 'Sat, 17 Oct 2026, 11:20',
    businessPurpose: 'Executive Early Morning Flight',
    journeyDetails: {
      pickupFullAddress: 'HBA Residence, 4th Block Koramangala, Bengaluru',
      pickupTime: '06:00',
      dropFullAddress: 'BLR Airport T1 - International Departures, Bengaluru',
      dropTime: '07:10',
      routeStats: '36.1 km • ~70 mins transit',
      etaBadge: 'Early Morning Transit',
    },
    lifecycleTimeline: buildLifecycleTimeline({
      status: 'DRIVER_ASSIGNED',
      code: '#REQ-298',
      driverName: 'Amit Sharma',
      vehicleText: 'Innova Crysta',
    }),
  },
];

/**
 * Mapping between UI status tabs and backend API query status filters.
 * Demonstrates SOLID Open-Closed Principle (OCP) and Single Responsibility Principle (SRP).
 */
export const STATUS_TAB_TO_API_STATUS: Record<string, string | undefined> = {
  ALL: undefined,
  [ORDER_STATUS.RECEIVED]: ORDER_STATUS.RECEIVED,
  [ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL]: ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL,
  [ORDER_STATUS.ACCEPTED]: ORDER_STATUS.ACCEPTED,
  [ORDER_STATUS.DRIVER_ASSIGNED]: ORDER_STATUS.DRIVER_ASSIGNED,
  [ORDER_STATUS.ONGOING]: ORDER_STATUS.ONGOING,
  [ORDER_STATUS.REJECTED]: ORDER_STATUS.REJECTED,
  [ORDER_STATUS.CANCELLED]: ORDER_STATUS.CANCELLED,
  [ORDER_STATUS.COMPLETED]: ORDER_STATUS.COMPLETED,
  // Backward compatibility aliases:
  PENDING_REVIEW: ORDER_STATUS.RECEIVED,
  IN_PROGRESS: ORDER_STATUS.ACCEPTED,
  [ORDER_STATUS.DRAFT]: undefined,
};

/**
 * Extensible status dot color map conforming to Open/Closed Principle (OCP).
 * New colors and statuses can be registered without editing UI component branching logic.
 */
export const STATUS_DOT_CLASS: Record<string, string> = {
  blue: 'bg-blue-600',
  purple: 'bg-purple-600',
  teal: 'bg-teal-600',
  indigo: 'bg-indigo-600',
  amber: 'bg-amber-500',
  green: 'bg-emerald-500',
  rose: 'bg-rose-500',
  slate: 'bg-slate-400',
};

/**
 * Maps raw backend TripRequestData to our UI TransportationRequestItem
 */
export function mapApiToRequestItem(item: TripRequestData): TransportationRequestItem {
  let mappedStatus: TransportationRequestItem['status'] = ORDER_STATUS.RECEIVED;
  let statusDisplay = 'Received';
  let statusColor: TransportationRequestItem['statusColor'] = 'amber';

  const rawTripStatus = String(item.tripStatus || item.assignment?.status || '').toUpperCase();
  const s = String(item.status || '').toUpperCase();

  // If tripStatus is CLOSED, make sure order status is also COMPLETED
  if (rawTripStatus === 'CLOSED' || s === ORDER_STATUS.COMPLETED) {
    mappedStatus = ORDER_STATUS.COMPLETED;
    statusDisplay = 'Completed';
    statusColor = 'green';
  } else if (rawTripStatus === ORDER_STATUS.ONGOING || s === ORDER_STATUS.ONGOING) {
    mappedStatus = ORDER_STATUS.ONGOING;
    statusDisplay = 'Ongoing';
    statusColor = 'teal';
  } else if (
    rawTripStatus === 'DRIVER_REACHED_PICKUP' ||
    rawTripStatus === 'ASSIGNED' ||
    rawTripStatus === 'DRIVER_REACHED_DESTINATION' ||
    rawTripStatus === 'ISSUE_IN_BETWEEN_TRIP' ||
    rawTripStatus === 'REASSIGNED' ||
    rawTripStatus === 'MISSED' ||
    s === ORDER_STATUS.DRIVER_ASSIGNED
  ) {
    mappedStatus = ORDER_STATUS.DRIVER_ASSIGNED;
    statusDisplay = 'Driver Assigned';
    statusColor = 'purple';
  } else if (s === ORDER_STATUS.ACCEPTED || s === 'IN_PROGRESS') {
    mappedStatus = ORDER_STATUS.ACCEPTED;
    statusDisplay = 'Accepted';
    statusColor = 'blue';
  } else if (s === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL) {
    mappedStatus = ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL;
    statusDisplay = 'Credit Hold';
    statusColor = 'amber';
  } else if (s === ORDER_STATUS.RECEIVED || s === 'PENDING' || s === 'PENDING_REVIEW') {
    mappedStatus = ORDER_STATUS.RECEIVED;
    statusDisplay = 'Received';
    statusColor = 'amber';
  } else if (s === ORDER_STATUS.REJECTED) {
    mappedStatus = ORDER_STATUS.REJECTED;
    statusDisplay = 'Rejected';
    statusColor = 'rose';
  } else if (s === ORDER_STATUS.CANCELLED || rawTripStatus === ORDER_STATUS.CANCELLED) {
    mappedStatus = ORDER_STATUS.CANCELLED;
    statusDisplay = 'Cancelled';
    statusColor = 'slate';
  } else if (s === ORDER_STATUS.DRAFT) {
    mappedStatus = ORDER_STATUS.DRAFT;
    statusDisplay = 'Draft';
    statusColor = 'slate';
  }

  const scheduledDate = item.scheduledAt ? new Date(item.scheduledAt) : new Date(item.createdAt);
  const now = new Date();
  const isToday =
    scheduledDate.getDate() === now.getDate() &&
    scheduledDate.getMonth() === now.getMonth() &&
    scheduledDate.getFullYear() === now.getFullYear();

  const formattedScheduled = isToday
    ? `Today, ${new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(scheduledDate)}`
    : new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(scheduledDate);

  const formattedScheduledFull = isNaN(scheduledDate.getTime())
    ? 'Flexible Timing'
    : new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(scheduledDate);

  const pickup = item.pickupAddress || 'Corporate Pickup Location';
  const drop = item.dropAddress || 'Corporate Drop-off Location';
  const vehicleName = item.vehicleMakeAndModel
    ? item.vehicleMakeAndModel
    : item.vehicleType
      ? item.vehicleType.charAt(0).toUpperCase() + item.vehicleType.slice(1)
      : 'Executive Vehicle';

  // Resolve distance and ETA (use API values, fallback to coordinates calculation if distance is missing)
  let distanceKm = item.distanceKm;
  if (!distanceKm && item.pickupLatitude && item.pickupLongitude && item.dropLatitude && item.dropLongitude) {
    const R = 6371;
    const dLat = ((item.dropLatitude - item.pickupLatitude) * Math.PI) / 180;
    const dLon = ((item.dropLongitude - item.pickupLongitude) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((item.pickupLatitude * Math.PI) / 180) *
      Math.cos((item.dropLatitude * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    distanceKm = Math.max(1, Math.round(R * c * 1.25 * 10) / 10);
  }

  const etaMinutes = item.etaMinutes ?? (distanceKm ? Math.max(10, Math.round(distanceKm * 2.1 + 6)) : null);
  const formattedEta = etaMinutes
    ? etaMinutes < 60
      ? `${etaMinutes} mins`
      : `${Math.floor(etaMinutes / 60)}h ${etaMinutes % 60}m`
    : null;

  const routeTag = distanceKm && formattedEta
    ? `${distanceKm} km • ETA: ${formattedEta}`
    : distanceKm
      ? `${distanceKm} km route`
      : formattedEta
        ? `ETA: ${formattedEta}`
        : undefined;

  // Check driver assignment from item.driver, item.assignment.driver, or item.driverName
  const driverData = item.driver || item.assignment?.driver;
  const resolvedDriverName = driverData?.fullName || (driverData as any)?.name || item.driverName || undefined;
  const assignedDriver: DriverInfo | undefined =
    driverData && (resolvedDriverName || driverData.phone)
      ? {
        name: resolvedDriverName || 'Assigned Driver',
        phone: driverData.phone || '',
        vehicleText: (item.vehicleNumber || driverData.vehicleNumber)
          ? `${item.vehicleNumber || driverData.vehicleNumber} • ${driverData.vehicleType || vehicleName}`
          : driverData.vehicleType || vehicleName,
        avatarUrl: driverData.avatarUrl,
        languages: 'English / Hindi',
      }
      : resolvedDriverName
        ? {
          name: resolvedDriverName,
          phone: '',
          vehicleText: item.vehicleNumber ? `${item.vehicleNumber} • ${vehicleName}` : vehicleName,
          languages: 'English / Hindi',
        }
        : undefined;

  // Resolve financial amounts and incidental expenses (supports tripAmount, backend tripAmout, and estimatedAmount)
  const parseOptionalAmount = (raw: unknown): number | undefined => {
    const parsed =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string' && raw.trim() !== ''
          ? Number(raw)
          : undefined;
    return parsed !== undefined && !Number.isNaN(parsed) ? parsed : undefined;
  };
  const tripAmount = parseOptionalAmount(item.tripAmount ?? item.tripAmout);
  const estimatedAmount = parseOptionalAmount(item.estimatedAmount);

  const rawExpenses = Array.isArray(item.expenses) ? item.expenses : [];
  const totalExpenses = rawExpenses.reduce((sum: number, exp: any) => {
    const amt = typeof exp.amount === 'number' ? exp.amount : parseFloat(exp.amount) || 0;
    return sum + amt;
  }, 0);

  const totalAmount = tripAmount !== undefined ? tripAmount + totalExpenses : undefined;

  const { config: categoryMeta, cleanNotes } = parseTripCategoryFromApiData(item);
  const categoryInfo = TRIP_CATEGORY_META[categoryMeta.category];

  return {
    id: item.id,
    refCode: item.code.startsWith('#') ? item.code : `#${item.code}`,
    tripType: categoryMeta.category,
    tripTypeDisplay: categoryInfo.label,
    scheduledDateLabel: formattedScheduled,
    scheduledTripDate: formattedScheduledFull,
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type:
        mappedStatus === ORDER_STATUS.ACCEPTED ||
        mappedStatus === ORDER_STATUS.DRIVER_ASSIGNED ||
        mappedStatus === ORDER_STATUS.ONGOING
          ? 'pickup_soon'
          : 'upcoming',
      text: statusDisplay,
    },
    origin: {
      label: 'ORIGIN',
      address: pickup,
      tag: routeTag,
    },
    destination: {
      label: 'DESTINATION',
      address: drop,
    },
    vehicle: {
      name: vehicleName,
      plateNumber: item.vehicleNumber || driverData?.vehicleNumber || undefined,
      tier: (() => {
        // Prefer the vehicle-level transmission string ('automatic' / 'manual')
        if (item.transmission) {
          const t = item.transmission.toLowerCase();
          return t === 'automatic' ? 'Automatic' : t === 'manual' ? 'Manual' : '';
        }
        // Fall back to the boolean flag on the trip request
        return item.automatic ? 'Automatic' : 'Manual';
      })(),
    },
    assignedDriver,
    status: mappedStatus,
    statusDisplay,
    statusColor,
    billingCode: (item as any).billingCode || undefined,
    metaText: `Submitted ${new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(item.createdAt))}`,
    requestedBy: resolveCompanyName(item.companyName),
    createdOn: new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(item.createdAt)),
    businessPurpose: cleanNotes || 'Corporate Transit Request',
    categoryMeta,
    journeyDetails: {
      pickupFullAddress: pickup,
      pickupTime: formattedScheduled,
      pickupLatitude: item.pickupLatitude,
      pickupLongitude: item.pickupLongitude,
      dropFullAddress: drop,
      dropTime: formattedEta ? `Est. ~${formattedEta}` : item.etaMinutes ? `Est. +${item.etaMinutes} mins` : 'Estimated on arrival',
      dropLatitude: item.dropLatitude,
      dropLongitude: item.dropLongitude,
      routeStats: distanceKm ? `${distanceKm} km` : 'Route plotted',
      etaBadge: formattedEta ? `ETA ~${formattedEta}` : 'Live route',
    },
    lifecycleTimeline: buildLifecycleTimeline({
      status: mappedStatus,
      rawStatus: item.status,
      tripStatus: item.tripStatus,
      code: item.code,
      createdAt: item.createdAt,
      scheduledAt: item.scheduledAt,
      notes: cleanNotes || null,
      driverName: resolvedDriverName,
      vehicleText: item.assignment?.driver?.vehicleNumber || item.vehicleNumber || item.vehicleMakeAndModel || undefined,
      assignmentStatus: item.assignment?.status,
    }),
    rawApiData: item,
    tripAmount,
    estimatedAmount,
    totalExpenses,
    totalAmount,
    expenses: rawExpenses,
  };
}
