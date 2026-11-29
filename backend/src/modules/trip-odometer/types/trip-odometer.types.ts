export interface StartOdometerDto {
  readingKm: number;
  photoKey: string;
  latitude?: number;
  longitude?: number;
}

export interface EndOdometerDto {
  readingKm: number;
  photoKey: string;
  latitude?: number;
  longitude?: number;
  gpsDistanceKm?: number;
}

export interface OdometerExplanationDto {
  explanation: string;
}

export interface ResolveOdometerDiscrepancyDto {
  action: 'ACCEPT' | 'ADJUST';
  adjustedDistanceKm?: number;
  resolutionNotes: string;
}

export interface DiscrepancyQueryDto {
  regionIds?: string[];
  page?: number;
  limit?: number;
  isDiscrepancyHeld?: boolean;
}

export interface OdometerVerificationResponse {
  id: string;
  tripId: string;
  startOdometerReading: number;
  startOdometerPhotoKey: string | null;
  startOdometerPhotoUrl?: string | null;
  endOdometerReading: number | null;
  endOdometerPhotoKey: string | null;
  endOdometerPhotoUrl?: string | null;
  odometerDistanceKm: number | null;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  isDiscrepancyHeld: boolean;
  driverExplanation: string | null;
  resolvedById: string | null;
  resolutionNote: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
