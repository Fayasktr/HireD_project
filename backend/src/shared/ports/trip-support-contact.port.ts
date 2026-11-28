export interface TripSupportRegionSummary {
  id: string;
  name: string;
  code: string;
}

export interface TripSupportContact {
  adminId: string;
  name: string | null;
  role: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  emergencyNumber: string | null;
  region: TripSupportRegionSummary | null;
  source: 'TRIP_REGION' | 'FALLBACK';
}

export interface ITripSupportContactResolver {
  resolveForRegion(regionId: string | null): Promise<TripSupportContact | null>;
  resolveForRegions(regionIds: Array<string | null>): Promise<Map<string, TripSupportContact>>;
}

export const noopTripSupportContactResolver: ITripSupportContactResolver = {
  async resolveForRegion(): Promise<null> {
    return null;
  },
  async resolveForRegions(): Promise<Map<string, TripSupportContact>> {
    return new Map();
  },
};
