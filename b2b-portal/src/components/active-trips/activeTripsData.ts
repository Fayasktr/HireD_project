import type { ActiveTripItem, ActiveTripsSummaryMetrics } from './activeTripsTypes';

export const INITIAL_ACTIVE_TRIPS: ActiveTripItem[] = [
  {
    id: 'trp-8492',
    tripCode: '#TRP-8492',
    tripName: 'Airport Executive Drop',
    status: 'IN_TRANSIT',
    statusLabel: 'IN TRANSIT',
    etaDisplay: '18 mins',
    distanceLeftDisplay: '~15.2 km left',
    timeline: [
      {
        id: 't1',
        time: '14:00',
        label: 'Dispatched',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2',
        time: '14:22',
        label: 'Picked Up',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't3',
        time: 'En Route',
        label: '68%',
        status: 'current',
        iconType: 'car',
      },
      {
        id: 't4',
        time: 'Est 15:10',
        label: 'BLR Airport',
        status: 'upcoming',
        iconType: 'plane',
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
      title: 'BLR Airport - Terminal 3',
      subtitle: 'Departure Ramp',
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
      [13.0358, 77.5970], // Hebbal Flyover
      [13.1007, 77.5963], // Yelahanka
      [13.1986, 77.7066], // Kempegowda Intl Airport
    ],
    originLocation: [12.9249, 77.6835],
    currentLocation: [13.0358, 77.5970], // Currently near Hebbal
    destinationLocation: [13.1986, 77.7066],
    destinationName: 'Kempegowda International Airport',
  },
  {
    id: 'trp-8495',
    tripCode: '#TRP-8495',
    tripName: 'Client Delegation Multi-Stop',
    status: 'DRIVER_ARRIVING',
    statusLabel: 'DRIVER ARRIVING',
    etaDisplay: '6 mins',
    distanceLeftDisplay: '~2.1 km away',
    timeline: [
      {
        id: 't2-1',
        time: '08:00',
        label: 'Dispatched',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2-2',
        time: '08:15',
        label: 'En Route to Pickup',
        status: 'completed',
        iconType: 'check',
      },
      {
        id: 't2-3',
        time: 'Arriving',
        label: '2.1 km',
        status: 'current',
        iconType: 'car',
      },
      {
        id: 't2-4',
        time: 'Next Stop',
        label: '3 Stops',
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
