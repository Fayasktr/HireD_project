export interface OrderAttemptCoordinatesDto {
  latitude: number;
  longitude: number;
}

export interface OrderAttemptDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber?: string | null;
}

export interface OrderAttemptVehicleDto {
  id: string;
  registrationNumber: string;
  makeAndModel: string;
}

export interface OrderAttemptEventDto {
  type: string;
  timestamp: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  coordinates?: OrderAttemptCoordinatesDto | null;
}

export interface OrderExecutionAttemptNodeDto {
  attemptNumber: number;
  tripId: string;
  tripCode: string;
  status: string;
  outcome?: string | null;
  driver: OrderAttemptDriverDto;
  vehicle?: OrderAttemptVehicleDto | null;
  scheduledAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  events: OrderAttemptEventDto[];
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: string;
    coordinates?: OrderAttemptCoordinatesDto | null;
  }>;
}

export interface OrderAttemptTreeResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  companyName: string | null;
  pickupAddress: string | null;
  dropAddress: string | null;
  totalAttempts: number;
  progression: string;
  attempts: OrderExecutionAttemptNodeDto[];
}

export interface OrderAttemptTreeDbRecord {
  id: string;
  code: string;
  status: string;
  createdAt: Date;
  scheduledAt: Date | null;
  pickupAddress?: string | null;
  dropAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  vehicleId?: string | null;
  vehicle?: {
    id: string;
    registrationNumber: string;
    makeAndModel: string;
  } | null;
  company?: {
    id: string;
    companyName: string;
  } | null;
  trip?: {
    id: string;
    code: string;
    status: string;
    outcome?: string | null;
    driverId: string;
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      phone: string;
      vehicleNumber?: string | null;
    };
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    endedAt?: Date | null;
    startLatitude?: number | null;
    startLongitude?: number | null;
    endLatitude?: number | null;
    endLongitude?: number | null;
    notes?: string | null;
    closureNote?: string | null;
    concerns?: Array<{
      id: string;
      type: string;
      reason: string;
      description: string;
      status: string;
      createdAt: Date;
      latitude?: number | null;
      longitude?: number | null;
    }>;
  } | null;
  trips?: Array<{
    id: string;
    code: string;
    status: string;
    outcome?: string | null;
    driverId: string;
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      phone: string;
      vehicleNumber?: string | null;
    };
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    endedAt?: Date | null;
    startLatitude?: number | null;
    startLongitude?: number | null;
    endLatitude?: number | null;
    endLongitude?: number | null;
    notes?: string | null;
    closureNote?: string | null;
    concerns?: Array<{
      id: string;
      type: string;
      reason: string;
      description: string;
      status: string;
      createdAt: Date;
      latitude?: number | null;
      longitude?: number | null;
    }>;
  }>;
}

export interface RecoveryTreeDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber?: string | null;
}

export interface RecoveryTreeInterruptionDto {
  interruptedAt: string | null;
  reason: string | null;
  requiresRescueDriver: boolean;
  strandedCoordinates: { latitude: number; longitude: number } | null;
  dispositionCode?: string | null;
  cargoStatus?: string | null;
}

export interface RecoveryTreeConcernDto {
  id: string;
  type: string;
  reason: string;
  description: string;
  status: string;
  createdAt: string;
  coordinates?: { latitude: number; longitude: number } | null;
}

export interface RecoveryTreeNodeDto {
  tripId: string;
  tripCode: string;
  status: string;
  outcome?: string | null;
  isRescueTrip: boolean;
  parentTripId?: string | null;
  driver: RecoveryTreeDriverDto;
  scheduledAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  interruption?: RecoveryTreeInterruptionDto | null;
  concerns: RecoveryTreeConcernDto[];
  childRescueTrips: RecoveryTreeNodeDto[];
}

export interface RecoveryTimelineEventDto {
  type: string;
  timestamp: string;
  tripCode?: string | null;
  description: string;
  metadata?: Record<string, unknown> | null;
  coordinates?: { latitude: number; longitude: number } | null;
}

export type RecoveryResolutionStatus =
  | 'UNINTERRUPTED'
  | 'RECOVERED'
  | 'IN_RESCUE'
  | 'FAILED'
  | 'CANCELLED';

export interface OrderRecoveryTreeResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  companyName: string | null;
  pickupAddress: string | null;
  dropAddress: string | null;
  totalTrips: number;
  totalInterruptions: number;
  hasActiveRescue: boolean;
  isRecovered: boolean;
  resolutionStatus: RecoveryResolutionStatus;
  finalDeliveryTripCode: string | null;
  visualProgression: string;
  summary: string;
  rootTrip: RecoveryTreeNodeDto | null;
  timeline: RecoveryTimelineEventDto[];
}

export interface OrderRecoveryTreeDbTripRecord {
  id: string;
  code: string;
  status: string;
  outcome?: string | null;
  driverId: string;
  parentTripId?: string | null;
  scheduledAt: Date;
  startedAt?: Date | null;
  completedAt?: Date | null;
  endedAt?: Date | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  strandedLatitude?: number | null;
  strandedLongitude?: number | null;
  requiresRescueDriver?: boolean;
  interruptionReason?: string | null;
  interruptedAt?: Date | null;
  dispositionCode?: string | null;
  cargoStatus?: string | null;
  notes?: string | null;
  closureNote?: string | null;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    vehicleNumber?: string | null;
  };
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: Date;
    latitude?: number | null;
    longitude?: number | null;
  }>;
}

export interface OrderRecoveryTreeDbRecord {
  id: string;
  code: string;
  status: string;
  createdAt: Date;
  scheduledAt?: Date | null;
  pickupAddress?: string | null;
  dropAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  company?: { id: string; companyName: string } | null;
  vehicle?: { id: string; registrationNumber: string; makeAndModel: string } | null;
  rootTrip: OrderRecoveryTreeDbTripRecord | null;
  allTrips: OrderRecoveryTreeDbTripRecord[];
}
