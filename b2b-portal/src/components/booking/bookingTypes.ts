export type TransitMode = 'point-to-point' | 'full-day' | 'recurring';
export type ShiftTier = '8h-80km' | '12h-120km' | 'custom';

export type VehicleCategory = 'sedan' | 'suv' | 'luxury' | 'hatchback' | 'commercial' | 'van';
export type TransmissionType = 'automatic' | 'manual';
export type FuelType = 'electric' | 'non-electric' | 'petrol' | 'diesel' | 'hybrid' | 'cng';

// Backward compatibility alias
export type VehicleTier = VehicleCategory;

export interface LocationCoordinate {
  address: string;
  lat: number;
  lng: number;
}

export interface VehicleCategoryData {
  id: VehicleCategory;
  name: string;
  popularExamples: string;
  badge?: string;
}

export const VEHICLE_CATEGORIES: VehicleCategoryData[] = [
  {
    id: 'sedan',
    name: 'Executive Sedan',
    popularExamples: 'Honda City, Dzire, Verna, Camry, Ciaz',
  },
  {
    id: 'suv',
    name: 'SUV / MUV',
    popularExamples: 'Innova Crysta / Hycross, Fortuner, XUV700, Creta',
    badge: 'Common Fleet',
  },
  {
    id: 'luxury',
    name: 'Luxury / Premium',
    popularExamples: 'Mercedes E/C-Class, BMW 3/5 Series, Audi A4/A6',
  },
  {
    id: 'hatchback',
    name: 'Hatchback / Compact',
    popularExamples: 'Swift, Baleno, i20, Tiago, Altroz',
  },
  {
    id: 'commercial',
    name: 'Commercial Van / Shuttle',
    popularExamples: 'Force Urbania, Traveller 12-16S, Toyota HiAce',
  },
];

// Helper export for vehicle tiers backwards compatibility if needed
export const VEHICLE_TIERS = VEHICLE_CATEGORIES;
