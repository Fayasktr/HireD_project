import type { ActiveTripStage } from '@/constants/orderStatuses';

export type TripStatus = ActiveTripStage;

export interface TripTimelineStep {
  id: string;
  label: string;
  time: string;
  sublabel?: string;
  status: 'completed' | 'current' | 'upcoming';
  iconType: 'check' | 'car' | 'plane' | 'flag';
}

export interface VehicleInfo {
  model: string;
  licensePlate: string;
  category: string;
}

export interface LocationDetail {
  title: string;
  subtitle: string;
  type: 'pickup' | 'destination' | 'waypoint';
}

export interface DriverInfo {
  id: string;
  name: string;
  rating: number;
  role: string;
  completedTrips: number;
  phone: string;
  avatarUrl?: string;
}

export interface TelemetryData {
  statusText: string;
  speed: string;
  traffic: string;
  telemetryStatus: 'OK' | 'DEGRADED' | 'OFFLINE';
  distanceLeftKm: number;
  estimatedMinutes: number;
}

export interface ActiveTripItem {
  id: string;
  tripCode: string; // e.g. '#TRP-8492'
  tripName: string; // e.g. 'Airport Executive Drop'
  status: TripStatus;
  statusLabel: string;
  etaDisplay: string;
  distanceLeftDisplay: string;
  distanceDisplay?: string;
  tripAmount?: number | null;
  notes?: string;
  category?: string;
  otpRequired?: boolean;
  timeline: TripTimelineStep[];
  vehicle: VehicleInfo;
  pickup: LocationDetail;
  destination: LocationDetail;
  telemetry: TelemetryData;
  driver: DriverInfo;
  // Map coordinates
  routeCoordinates: [number, number][]; // [lat, lng]
  currentLocation: [number, number];
  destinationLocation: [number, number];
  originLocation: [number, number];
  destinationName: string;
}

export interface ActiveTripsSummaryMetrics {
  activeVehiclesCount: number;
  averageEtaMinutes: number;
  totalDistanceLeftKm: number;
  fleetConnectivity: 'Good' | 'Fair' | 'Poor';
}
