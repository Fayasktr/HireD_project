export type LocationStatus = 'ACTIVE' | 'INACTIVE'

export interface OperatingLocation {
  id: string
  name: string
  region: string
  hubAddress: string
  operatingRadiusKm: number
  contactPhone?: string
  status: LocationStatus
  fleetCount?: number
  createdAt: string
  updatedAt: string
}

export interface CreateLocationPayload {
  name: string
  region: string
  hubAddress: string
  operatingRadiusKm: number
  contactPhone?: string
  status: LocationStatus
}

export interface UpdateLocationPayload {
  name?: string
  region?: string
  hubAddress?: string
  operatingRadiusKm?: number
  contactPhone?: string
  status?: LocationStatus
}

export interface PointOfContactConfig {
  email: string
  primaryPhone: string
  secondaryPhone?: string
  whatsappNumber: string
  supportHours: string
  emergencyHotline?: string
  updatedAt?: string
  updatedBy?: string
}

export interface UpdatePointOfContactPayload {
  email: string
  primaryPhone: string
  secondaryPhone?: string
  whatsappNumber: string
  supportHours?: string
  emergencyHotline?: string
}
