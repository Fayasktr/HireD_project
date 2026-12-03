import type { LocationStatus, ZoneStatus } from '../Constants/ProfileConstants'

export type { LocationStatus, ZoneStatus }

export interface AdminZone {
  id: string
  name: string | null
  address?: string | null
  phone: string | null
  status: ZoneStatus | null
}

export interface AdminContact {
  supportEmail: string | null
  supportPhone: string | null
  secondaryPhone: string | null
  whatsappOperationsNumber: string | null
  emergencyNumber: string | null
}

export interface AdminProfile {
  name: string
  email: string
  contact: AdminContact | null
  zones: AdminZone[]
}

export interface CreateZonePayload {
  name: string
  phone: string
  status: ZoneStatus
  address?: string | null
}

export interface UpdateZoneStatusPayload {
  status: ZoneStatus
}

export interface UpdateContactPayload {
  supportEmail?: string | null
  supportPhone?: string | null
  secondaryPhone?: string | null
  whatsappOperationsNumber?: string | null
  emergencyNumber?: string | null
}

// UI Adapter types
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
  supportHours?: string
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
