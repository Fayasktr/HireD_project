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
  { value: 'ALL', label: 'All Applications', description: 'Show all applicant driver records' },
  {
    value: 'PENDING_ONBOARDING',
    label: 'Submitted / New',
    description: 'Newly registered drivers with pending profile setup',
  },
  {
    value: 'PENDING_REVIEW',
    label: 'Awaiting Verification',
    description: 'Drivers with pending document reviews',
  },
  {
    value: 'RE_UPLOADED',
    label: 'Re-uploaded Documents',
    description: 'Drivers with re-uploaded documents awaiting re-inspection',
  },
  {
    value: 'CORRECTIONS',
    label: 'Requires Re-upload',
    description: 'Drivers with rejected documents or pending onboarding',
  },
  {
    value: 'APPROVED',
    label: 'Approved',
    description: 'Drivers with all KYC documents approved, ready for activation',
  },
  {
    value: 'ACTIVE',
    label: 'Active Fleet',
    description: 'Activated operational drivers',
  },
  {
    value: 'SUSPENDED',
    label: 'Suspended',
    description: 'Restricted or suspended driver accounts',
  },
]

export const ZONE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Zones', description: 'Show applicants from all service cities' },
  { value: 'Trivandrum', label: 'Trivandrum', description: 'Thiruvananthapuram operational zone' },
  { value: 'Kochi', label: 'Kochi', description: 'Kochi / Ernakulam operational zone' },
  { value: 'Hyderabad', label: 'Hyderabad', description: 'Hyderabad operational zone' },
]

export const LIMIT_FILTER_OPTIONS = [5, 10, 20, 50]

