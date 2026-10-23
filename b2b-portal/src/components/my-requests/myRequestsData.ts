import type { TransportationRequestItem, DriverInfo } from './myRequestsTypes';
import type { TripRequestData } from '../../services/tripRequestService';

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
    lifecycleTimeline: [
      {
        title: 'Submitted by Travel Desk',
        timestamp: '14:10',
        status: 'completed',
        description: 'Initiated via Corporate Portal (Ref: PRD-781)',
      },
      {
        title: 'Ops Desk Approved & Scheduled',
        timestamp: '14:18',
        status: 'completed',
        description: 'Priority executive queue SLA cleared',
      },
      {
        title: 'Chauffeur Assigned: Rajesh Kumar',
        timestamp: '14:22',
        status: 'completed',
        description: 'Toyota Innova Crysta • KA 01 MJ 4920',
      },
      {
        title: 'Transit to Origin (Scheduled 16:30)',
        timestamp: 'In 2h',
        status: 'in_progress',
        description: 'Driver on standby 15 mins prior to pickup',
      },
      {
        title: 'Drop-off & Auto-Reconciled Invoice',
        timestamp: 'Pending',
        status: 'pending',
        description: 'Billed to ABC Technologies corporate account',
      },
    ],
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
    lifecycleTimeline: [
      {
        title: 'Submitted by Executive Coordination Team',
        timestamp: '15:40',
        status: 'completed',
        description: 'Full-day charter schedule confirmed',
      },
      {
        title: 'Operations Desk Pairing Chauffeur',
        timestamp: '15:42',
        status: 'in_progress',
        description: 'Evaluating premium multilingual drivers with Camry fleet',
      },
      {
        title: 'Driver Allocation & Dispatch',
        timestamp: 'Pending',
        status: 'pending',
        description: 'Will be confirmed 6 hours prior to start',
      },
    ],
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
    lifecycleTimeline: [
      {
        title: 'Submitted by Engineering Admin',
        timestamp: '17:15',
        status: 'completed',
        description: 'Request submitted for 12-seater shuttle',
      },
      {
        title: 'Ops Review: Fleet Unavailable',
        timestamp: '17:40',
        status: 'completed',
        description: 'Shuttle capacity fully allocated for evening peak shift',
      },
    ],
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
    lifecycleTimeline: [
      {
        title: 'Submitted by Executive Assistant',
        timestamp: '11:20',
        status: 'completed',
        description: 'Airport departure booking initiated',
      },
      {
        title: 'Driver Confirmed: Amit Sharma',
        timestamp: '12:00',
        status: 'completed',
        description: 'Chauffeur and Innova Crysta secured',
      },
    ],
  },
];

/**
 * Mapping between UI status tabs and backend API query status filters.
 * Demonstrates SOLID Open-Closed Principle (OCP) and Single Responsibility Principle (SRP).
 */
export const STATUS_TAB_TO_API_STATUS: Record<string, string | undefined> = {
  ALL: undefined,
  PENDING_REVIEW: 'RECEIVED',
  IN_PROGRESS: 'ACCEPTED',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  DRIVER_ASSIGNED: 'ACCEPTED', // alias for backward compatibility

  DRAFT: undefined,
};

/**
 * Maps raw backend TripRequestData to our UI TransportationRequestItem
 */
export function mapApiToRequestItem(item: TripRequestData): TransportationRequestItem {
  let mappedStatus: TransportationRequestItem['status'] = 'PENDING_REVIEW';
  let statusDisplay = 'Pending Review';
  let statusColor: TransportationRequestItem['statusColor'] = 'amber';

  const s = String(item.status || '').toUpperCase();
  if (s === 'ACCEPTED') {
    mappedStatus = 'IN_PROGRESS';
    statusDisplay = 'In Progress';
    statusColor = 'blue';
  } else if (s === 'RECEIVED') {
    mappedStatus = 'PENDING_REVIEW';
    statusDisplay = 'Pending Review';
    statusColor = 'amber';
  } else if (s === 'REJECTED') {
    mappedStatus = 'REJECTED';
    statusDisplay = 'Rejected';
    statusColor = 'rose';
  } else if (s === 'CANCELLED') {
    mappedStatus = 'CANCELLED';
    statusDisplay = 'Cancelled';
    statusColor = 'slate';
  } else if (s === 'DRAFT') {
    mappedStatus = 'DRAFT';
    statusDisplay = 'Draft';
    statusColor = 'slate';
  } else if (s === 'COMPLETED') {
    mappedStatus = 'COMPLETED';
    statusDisplay = 'Completed';
    statusColor = 'green';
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

  const isInProgress = mappedStatus === 'IN_PROGRESS';
  const isCompleted = mappedStatus === 'COMPLETED';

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

  // Check driver assignment from response
  const driverData = item.assignment?.driver;
  const assignedDriver: DriverInfo | undefined =
    driverData && (driverData.fullName || driverData.phone)
      ? {
        name: driverData.fullName || 'Assigned Driver',
        phone: driverData.phone || '',
        vehicleText: (item.vehicleNumber || driverData.vehicleNumber)
          ? `${item.vehicleNumber || driverData.vehicleNumber} • ${driverData.vehicleType || vehicleName}`
          : driverData.vehicleType || vehicleName,
        avatarUrl: driverData.avatarUrl,
        languages: 'English / Hindi',
      }
      : undefined;

  return {
    id: item.id,
    refCode: item.code.startsWith('#') ? item.code : `#${item.code}`,
    tripType: item.tripType || 'POINT_TO_POINT',
    tripTypeDisplay: item.tripType ? item.tripType.replace(/_/g, '-') : 'POINT-TO-POINT',
    scheduledDateLabel: formattedScheduled,
    scheduledTripDate: formattedScheduledFull,
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: isInProgress ? 'pickup_soon' : 'upcoming',
      text: isInProgress ? 'In Progress' : mappedStatus === 'REJECTED' ? 'Rejected' : mappedStatus === 'CANCELLED' ? 'Cancelled' : 'Scheduled',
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
    billingCode: item.companyName
      ? `Company: ${item.companyName}`
      : `Company: ${item.companyId?.slice(0, 8)}`,
    metaText: `Submitted ${new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(item.createdAt))}`,
    requestedBy: item.companyName || 'Corporate Partner',
    createdOn: new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(item.createdAt)),
    businessPurpose: item.notes || 'Corporate Transit Request',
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
    lifecycleTimeline: [
      {
        title: 'Submitted',
        timestamp: 'Created',
        status: 'completed',
        description: `Order Code: ${item.code}`,
      },
      {
        title: isInProgress
          ? 'Approved & In Progress'
          : mappedStatus === 'REJECTED'
            ? 'Request Declined'
            : mappedStatus === 'CANCELLED'
              ? 'Request Cancelled'
              : isCompleted
                ? 'Approved & Completed'
                : 'Operations Desk Review',
        timestamp: 'Current',
        status: isInProgress || isCompleted || mappedStatus === 'REJECTED' || mappedStatus === 'CANCELLED' ? 'completed' : 'in_progress',
        description: mappedStatus === 'REJECTED'
          ? (item.notes || 'Capacity unavailable')
          : mappedStatus === 'CANCELLED'
            ? 'Cancelled by operations'
            : 'Central operations monitoring request lifecycle',
      },
      {
        title: isInProgress || isCompleted
          ? 'Driver reached the pickup location'
          : 'Driver Assignment & Dispatch',
        timestamp: isInProgress ? 'Active' : isCompleted ? 'Completed' : 'Pending',
        status: isCompleted ? 'completed' : isInProgress ? 'in_progress' : 'pending',
        description: isInProgress || isCompleted
          ? 'Driver arrived at scheduled pickup location'
          : 'Awaiting driver confirmation',
      },
      {
        title: 'Trip has been completed',
        timestamp: isCompleted ? 'Completed' : 'Pending',
        status: isCompleted ? 'completed' : 'pending',
        description: isCompleted ? 'Trip completed successfully' : 'Pending trip completion',
      },
    ],
    rawApiData: item,
  };
}
