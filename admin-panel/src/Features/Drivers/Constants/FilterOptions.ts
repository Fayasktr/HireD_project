export const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Fleet', description: 'Show all registered and active drivers' },
  { value: 'ACTIVE', label: 'Active Drivers', description: 'Show drivers ready for dispatch assignments' },
  { value: 'SUSPENDED', label: 'Suspended', description: 'Show restricted or suspended driver accounts' },
]

export const VEHICLE_OPTIONS = [
  { value: 'ALL', label: 'All Vehicle Types' },
  { value: 'CAR', label: 'Car' },
  { value: 'VAN', label: 'Van' },
  { value: 'PICKUP', label: 'Pickup' },
  { value: 'TRAVELLER', label: 'Traveller' },
]

export const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Applications', description: 'Show the full onboarding queue' },
  { value: 'PENDING_ONBOARDING', label: 'New Applications', description: 'Drivers in the initial onboarding stage' },
  { value: 'PENDING_REVIEW', label: 'Awaiting Verification', description: 'Drivers in the document verification stage' },
  { value: 'CORRECTIONS', label: 'Re-uploaded Documents', description: 'Replacement documents ready for staff to review' },
  { value: 'REUPLOAD_PENDING', label: 'Waiting for Re-upload', description: 'Drivers with documents that were rejected' },
  { value: 'READY_FOR_ACTIVATION', label: 'Ready for Activation', description: 'Drivers with all required identity documents approved' },
]

export const ZONE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Zones', description: 'Show applicants from all service cities' },
  { value: 'Trivandrum', label: 'Trivandrum', description: 'Thiruvananthapuram operational zone' },
  { value: 'Kochi', label: 'Kochi', description: 'Kochi / Ernakulam operational zone' },
  { value: 'Hyderabad', label: 'Hyderabad', description: 'Hyderabad operational zone' },
]

export const LIMIT_FILTER_OPTIONS = [6, 12, 24, 48]

