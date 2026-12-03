export const INLINE_VEHICLE_CATEGORIES = ['car', 'pickup', 'van', 'traveller'] as const;

export const VEHICLE_CATEGORIES = [
  ...INLINE_VEHICLE_CATEGORIES,
  'sedan',
  'suv',
  'luxury',
  'hatchback',
  'commercial',
] as const;

export const VEHICLE_TRANSMISSIONS = ['manual', 'automatic'] as const;

export const INLINE_VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'electric', 'cng'] as const;

export const VEHICLE_FUEL_TYPES = [
  ...INLINE_VEHICLE_FUEL_TYPES,
  'hybrid',
  'non-electric',
] as const;

export const VEHICLE_STATUS = {
  AVAILABLE: 'available',
  ON_TRIP: 'on_trip',
} as const;
