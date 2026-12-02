export const VEHICLE_FUEL_TYPE_VALUES = {
  DIESEL: 'diesel',
  PETROL: 'petrol',
  ELECTRIC: 'electric',
  CNG: 'cng',
} as const;

export const COMPANY_VEHICLE_DELETION_RESULTS = {
  DELETED: 'deleted',
  NOT_FOUND: 'not_found',
  ACTIVE_TRIP: 'active_trip',
} as const;

export const COMPANY_VEHICLES_MESSAGES = {
  CREATED: 'Vehicle added successfully.',
  RETRIEVED: 'Vehicles retrieved successfully.',
  UPDATED: 'Vehicle updated successfully.',
  DELETED: 'Vehicle deleted successfully.',
} as const;

export const COMPANY_VEHICLES_ERRORS = {
  VEHICLE_NOT_FOUND: 'Company vehicle not found.',
  ACTIVE_TRIP_DELETE_FORBIDDEN: 'Cannot delete a vehicle with an active or upcoming trip.',
  DUPLICATE_REGISTRATION: 'A vehicle with this registration number already exists for your company.',
} as const;
