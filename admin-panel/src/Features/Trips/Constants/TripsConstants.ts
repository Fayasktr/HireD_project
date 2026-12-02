export const TRIP_FILTER_STATUS = {
  ALL: 'ALL',
  UNASSIGNED: 'UNASSIGNED',
  ASSIGNED: 'ASSIGNED',
  STARTED: 'STARTED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  CLOSED: 'CLOSED',
  FAILED: 'FAILED',
  INTERRUPTED: 'INTERRUPTED',
} as const

export type TripStatus = (typeof TRIP_FILTER_STATUS)[keyof typeof TRIP_FILTER_STATUS]

export const VEHICLE_REQUIREMENT_TYPE = {
  CAR: 'Car',
  PICKUP: 'Pickup',
  VAN: 'Van',
  TRAVELLER: 'Traveller',
  EXECUTIVE_SEDAN: 'Executive Sedan',
  SUV_MUV: 'SUV/MUV',
  LUXURY_PREMIUM: 'Luxury/Premium',
  HATCHBACK_COMPACT: 'Hatchback/Compact',
  COMMERCIAL_VAN_SHUTTLE: 'Commercial Van/Shuttle',
} as const

export type VehicleRequirementType =
  (typeof VEHICLE_REQUIREMENT_TYPE)[keyof typeof VEHICLE_REQUIREMENT_TYPE]

export const ODOMETER_RESOLUTION_ACTION = {
  ACCEPT: 'ACCEPT',
  ADJUST: 'ADJUST',
} as const

export type OdometerResolutionAction =
  (typeof ODOMETER_RESOLUTION_ACTION)[keyof typeof ODOMETER_RESOLUTION_ACTION]
