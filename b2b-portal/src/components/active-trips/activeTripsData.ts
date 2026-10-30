import type { ActiveTripItem, ActiveTripsSummaryMetrics } from './activeTripsTypes';
import type { TransportationRequestItem, TimelineEvent } from '../my-requests/myRequestsTypes';

export const INITIAL_ACTIVE_TRIPS: ActiveTripItem[] = [
  {
    id: 'trp-ord-0002',
    tripCode: '#ORD-0002',
    tripName: 'Tech Park Executive Transit',
    notes: 'Tech Park Executive Transit',
    tripAmount: 2400,
    status: 'IN_TRANSIT',
    statusLabel: 'IN TRANSIT',
    etaDisplay: '18 mins',
    distanceDisplay: '15.2 km',
    distanceLeftDisplay: '15.2 km',
    timeline: [
      {
        id: 't1',
        time: 'Confirmed',
        label: '',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2',
        time: 'Assigned Driver',
        label: '',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't3',
        time: 'En Route',
        label: '',
        status: 'current',
        iconType: 'car',
      },
      {
        id: 't4',
        time: 'EST Time',
        label: '',
        status: 'upcoming',
        iconType: 'flag',
      },
    ],
    vehicle: {
      model: 'Toyota Innova Crysta',
      licensePlate: 'KA 01 MJ 4920',
      category: 'Executive SUV',
    },
    pickup: {
      title: 'ABC Technologies HQ, Gate 3',
      subtitle: 'Exec Porch',
      type: 'pickup',
    },
    destination: {
      title: 'Prestige Tech Park, Outer Ring Road',
      subtitle: 'Building Alpha, West Wing',
      type: 'destination',
    },
    telemetry: {
      statusText: 'Approaching Outer Ring Road Flyover • Speed: 48 km/h • Traffic: Low to Moderate',
      speed: '48 km/h',
      traffic: 'Low to Moderate',
      telemetryStatus: 'OK',
      distanceLeftKm: 15.2,
      estimatedMinutes: 18,
    },
    driver: {
      id: 'drv-01',
      name: 'Rajesh Kumar',
      rating: 4.9,
      role: 'Senior Chauffeur',
      completedTrips: 1420,
      phone: '+91 98450 12345',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
    routeCoordinates: [
      [12.9249, 77.6835], // ABC Tech (Bellandur)
      [12.9352, 77.6245], // Koramangala
      [12.9716, 77.5946], // MG Road / Central
      [13.0012, 77.6521], // Indiranagar
      [12.9568, 77.7011], // Outer Ring Road / Tech Park
    ],
    originLocation: [12.9249, 77.6835],
    currentLocation: [12.9716, 77.5946],
    destinationLocation: [12.9568, 77.7011],
    destinationName: 'Prestige Tech Park',
  },
  {
    id: 'trp-ord-0001',
    tripCode: '#ORD-0001',
    tripName: 'Client Delegation Multi-Stop',
    notes: 'Client Delegation Multi-Stop',
    tripAmount: 1850,
    status: 'DRIVER_ARRIVING',
    statusLabel: 'ASSIGNED & EN ROUTE',
    etaDisplay: '6 mins',
    distanceDisplay: '2.1 km',
    distanceLeftDisplay: '2.1 km',
    timeline: [
      {
        id: 't2-1',
        time: 'Confirmed',
        label: '',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2-2',
        time: 'Assigned Driver',
        label: '',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2-3',
        time: 'Arriving',
        label: '',
        status: 'current',
        iconType: 'car',
      },
      {
        id: 't2-4',
        time: 'EST Time',
        label: '',
        status: 'upcoming',
        iconType: 'flag',
      },
    ],
    vehicle: {
      model: 'Toyota Camry',
      licensePlate: 'KA 04 EA 1102',
      category: 'Premium Sedan',
    },
    pickup: {
      title: 'Tech Vista HQ, Building 4',
      subtitle: 'Main Porch',
      type: 'pickup',
    },
    destination: {
      title: 'Central Business District',
      subtitle: '(3 Stops)',
      type: 'destination',
    },
    telemetry: {
      statusText: 'On approach via Outer Ring Road • Speed: 36 km/h • Traffic: Moderate',
      speed: '36 km/h',
      traffic: 'Moderate',
      telemetryStatus: 'OK',
      distanceLeftKm: 2.1,
      estimatedMinutes: 6,
    },
    driver: {
      id: 'drv-02',
      name: 'Amit Sharma',
      rating: 4.85,
      role: 'Executive Chauffeur',
      completedTrips: 980,
      phone: '+91 99160 54321',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    },
    routeCoordinates: [
      [12.9850, 77.7280], // Whitefield
      [12.9568, 77.7011], // Marathahalli
      [12.9716, 77.5946], // CBD
    ],
    originLocation: [12.9850, 77.7280],
    currentLocation: [12.9568, 77.7011],
    destinationLocation: [12.9716, 77.5946],
    destinationName: 'Central Business District',
  },
];

export const INITIAL_SUMMARY_METRICS: ActiveTripsSummaryMetrics = {
  activeVehiclesCount: 2,
  averageEtaMinutes: 24,
  totalDistanceLeftKm: 17.3,
  fleetConnectivity: 'Good',
};

import type { ActiveTripApiItem } from '../../services/tripRequestService';

/**
 * Formats a numeric value into INR currency representation (₹X,XXX.XX or ₹X,XXX)
 */
export function formatINR(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

/**
 * Maps backend Active Trip API projection to presentation ActiveTripItem
 */
export function mapApiToActiveTripItem(item: ActiveTripApiItem): ActiveTripItem {
  const isOngoing = item.tripStatus === 'ONGOING' || item.assignment?.status === 'ONGOING';
  const driverName =
    item.driver?.fullName ||
    item.assignment?.driver?.fullName ||
    'Assigned Chauffeur';
  const driverPhone =
    item.driver?.phone ||
    item.assignment?.driver?.phone ||
    '';
  const vehicleName =
    item.vehicleMakeAndModel ||
    item.vehicle?.makeAndModel ||
    item.vehicle?.model ||
    (item.vehicleType ? `${item.vehicleType.toUpperCase()} Fleet Vehicle` : 'Executive Fleet Vehicle');
  const licensePlate =
    item.vehicleNumber ||
    item.vehicle?.registrationNumber ||
    item.vehicle?.licensePlate ||
    'Fleet Allocated';
  const pickupAddr = item.pickupAddress || 'Corporate Pickup Point';
  const dropAddr = item.dropAddress || 'Destination Location';

  const pickupLat = item.pickupLatitude || 12.9716;
  const pickupLng = item.pickupLongitude || 77.5946;
  const dropLat = item.dropLatitude || 12.9352;
  const dropLng = item.dropLongitude || 77.6245;

  const currentLat = isOngoing ? (pickupLat + dropLat) / 2 : pickupLat;
  const currentLng = isOngoing ? (pickupLng + dropLng) / 2 : pickupLng;

  const distanceKm =
    typeof item.distanceKm === 'number' ? item.distanceKm : isOngoing ? 8.4 : 14.5;
  const etaMins =
    typeof item.etaMinutes === 'number' ? item.etaMinutes : isOngoing ? 15 : 25;

  const codeFormatted = item.code
    ? item.code.startsWith('#')
      ? item.code
      : `#${item.code}`
    : `#ORD-${item.id.slice(0, 8).toUpperCase()}`;

  const rawTripAmount =
    typeof item.tripAmount === 'number'
      ? item.tripAmount
      : typeof item.amount === 'number'
      ? item.amount
      : null;

  return {
    id: item.id,
    tripCode: codeFormatted,
    tripName: item.notes || `${vehicleName} Transfer`,
    notes: item.notes || undefined,
    tripAmount: rawTripAmount,
    status: isOngoing ? 'IN_TRANSIT' : 'DRIVER_ARRIVING',
    statusLabel: isOngoing ? 'IN TRANSIT' : 'ASSIGNED & EN ROUTE',
    etaDisplay: `${etaMins} mins`,
    distanceDisplay: `${distanceKm} km`,
    distanceLeftDisplay: `${distanceKm} km`,
    timeline: [
      {
        id: `t-${item.id}-1`,
        time: 'Confirmed',
        label: '',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: `t-${item.id}-2`,
        time: 'Assigned Driver',
        label: '',
        status: 'completed',
        iconType: 'car',
      },
      {
        id: `t-${item.id}-3`,
        time: isOngoing ? 'En Route' : 'Arriving',
        label: '',
        status: 'current',
        iconType: 'car',
      },
      {
        id: `t-${item.id}-4`,
        time: 'EST Time',
        label: '',
        status: 'upcoming',
        iconType: 'flag',
      },
    ],
    vehicle: {
      model: vehicleName,
      licensePlate,
      category: item.vehicleType ? item.vehicleType.toUpperCase() : 'Executive Fleet',
    },
    pickup: {
      title: pickupAddr.split(',')[0] || pickupAddr,
      subtitle: pickupAddr.split(',').slice(1).join(',').trim() || 'Scheduled Pickup',
      type: 'pickup',
    },
    destination: {
      title: dropAddr.split(',')[0] || dropAddr,
      subtitle: dropAddr.split(',').slice(1).join(',').trim() || 'Scheduled Drop',
      type: 'destination',
    },
    telemetry: {
      statusText: isOngoing
        ? `In Transit to destination • Driver: ${driverName} • ETA: ${etaMins} mins`
        : `Driver ${driverName} assigned and preparing pickup`,
      speed: isOngoing ? '42 km/h' : '0 km/h',
      traffic: 'Moderate',
      telemetryStatus: 'OK',
      distanceLeftKm: distanceKm,
      estimatedMinutes: etaMins,
    },
    driver: {
      id: `drv-${item.id.slice(0, 6)}`,
      name: driverName,
      rating: 4.9,
      role: 'Assigned Corporate Chauffeur',
      completedTrips: 450,
      phone: driverPhone,
      avatarUrl: item.assignment?.driver?.avatarUrl || item.driver?.avatarUrl || undefined,
    },
    routeCoordinates: [
      [pickupLat, pickupLng],
      [(pickupLat * 2 + dropLat) / 3, (pickupLng * 2 + dropLng) / 3],
      [currentLat, currentLng],
      [(pickupLat + dropLat * 2) / 3, (pickupLng + dropLng * 2) / 3],
      [dropLat, dropLng],
    ],
    originLocation: [pickupLat, pickupLng],
    currentLocation: [currentLat, currentLng],
    destinationLocation: [dropLat, dropLng],
    destinationName: dropAddr.split(',')[0] || dropAddr,
  };
}

/**
 * Maps an ActiveTripItem to a TransportationRequestItem for the RequestDetailsDrawer
 * ensuring seamless detail viewing with complete milestone timeline.
 */
export function mapActiveTripToRequestItem(activeTrip: ActiveTripItem): TransportationRequestItem {
  const isTransit = activeTrip.status === 'IN_TRANSIT';

  const lifecycleTimeline: TimelineEvent[] = activeTrip.timeline.map((step) => ({
    title: step.label,
    timestamp: step.time,
    status:
      step.status === 'completed'
        ? 'completed'
        : step.status === 'current'
          ? 'in_progress'
          : 'pending',
    description:
      step.status === 'completed'
        ? 'Milestone completed'
        : step.status === 'current'
          ? 'Currently in progress'
          : 'Upcoming milestone',
  }));

  const pickupFull = activeTrip.pickup.subtitle
    ? `${activeTrip.pickup.title}, ${activeTrip.pickup.subtitle}`
    : activeTrip.pickup.title;

  const dropFull = activeTrip.destination.subtitle
    ? `${activeTrip.destination.title}, ${activeTrip.destination.subtitle}`
    : activeTrip.destination.title;

  return {
    id: activeTrip.id,
    refCode: activeTrip.tripCode,
    tripType: 'POINT_TO_POINT',
    tripTypeDisplay: 'Point-to-Point Transit',
    scheduledDateLabel: 'Today',
    scheduledTripDate: 'Today',
    timingLabel: 'SCHEDULED PICKUP',
    timingBadge: {
      type: 'pickup_soon',
      text: isTransit ? 'In Transit' : 'Driver Arriving',
      subtext: activeTrip.etaDisplay,
    },
    origin: {
      label: 'PICKUP LOCATION',
      address: pickupFull,
    },
    destination: {
      label: 'DESTINATION',
      address: dropFull,
    },
    vehicle: {
      name: activeTrip.vehicle.model,
      tier: activeTrip.vehicle.category,
      plateNumber: activeTrip.vehicle.licensePlate,
    },
    status: isTransit ? 'ONGOING' : 'DRIVER_ASSIGNED',
    statusDisplay: isTransit ? 'In Transit' : 'Driver Assigned',
    statusColor: isTransit ? 'teal' : 'purple',
    assignedDriver: {
      name: activeTrip.driver.name,
      rating: activeTrip.driver.rating,
      vehicleText: activeTrip.vehicle.model,
      phone: activeTrip.driver.phone,
      avatarUrl: activeTrip.driver.avatarUrl,
    },
    lifecycleTimeline,
    journeyDetails: {
      pickupFullAddress: pickupFull,
      pickupTime: 'Scheduled',
      pickupLatitude: activeTrip.originLocation?.[0],
      pickupLongitude: activeTrip.originLocation?.[1],
      dropFullAddress: dropFull,
      dropTime: activeTrip.etaDisplay,
      dropLatitude: activeTrip.destinationLocation?.[0],
      dropLongitude: activeTrip.destinationLocation?.[1],
      routeStats: `${activeTrip.distanceLeftDisplay} • ${activeTrip.etaDisplay}`,
      etaBadge: activeTrip.etaDisplay,
    },
    requestedBy: 'Fleet Dispatch',
    createdOn: 'Today',
    businessPurpose: activeTrip.tripName,
  };
}
