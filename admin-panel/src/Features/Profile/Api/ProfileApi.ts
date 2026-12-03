import { HTTP_STATUS } from '@/Lib/Constants'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { PROFILE_ENDPOINTS } from './Endpoints'
import {
  EMPTY_ADMIN_PROFILE,
  EMPTY_POINT_OF_CONTACT,
} from './ReferenceProfile'
import type {
  AdminProfile,
  AdminZone,
  CreateZonePayload,
  ZoneStatus,
  UpdateContactPayload,
  OperatingLocation,
  CreateLocationPayload,
  UpdateLocationPayload,
  PointOfContactConfig,
  UpdatePointOfContactPayload,
} from '../Types'

// In-memory state initialized to empty unconfigured state
let localProfile: AdminProfile = { ...EMPTY_ADMIN_PROFILE }
let localLocations: OperatingLocation[] = []
let localContact: PointOfContactConfig = { ...EMPTY_POINT_OF_CONTACT }

function mapZoneToLocation(zone: AdminZone): OperatingLocation {
  return {
    id: zone.id,
    name: zone.name || 'Unnamed Zone',
    region: zone.name ? `${zone.name} Operational Zone` : 'General Zone',
    hubAddress: zone.address || '',
    operatingRadiusKm: 30,
    contactPhone: zone.phone || undefined,
    status: zone.status || 'ACTIVE',
    fleetCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

function mapContactToConfig(contact: AdminProfile['contact']): PointOfContactConfig {
  return {
    email: contact?.supportEmail || '',
    primaryPhone: contact?.supportPhone || '',
    whatsappNumber: contact?.whatsappOperationsNumber || '',
    emergencyHotline: contact?.emergencyNumber || '',
    secondaryPhone: contact?.secondaryPhone || '',
    supportHours: '24/7 Dedicated Ops Desk',
    updatedAt: new Date().toISOString(),
    updatedBy: 'Super Admin',
  }
}

let inFlightProfilePromise: Promise<AdminProfile> | null = null

export const profileApi = {
  // --- OFFICIAL ENDPOINTS ---

  /**
   * GET /api/v1/admin/profile
   * Returns authenticated admin profile with contact info and zones
   */
  async getProfile(): Promise<AdminProfile> {
    if (inFlightProfilePromise) {
      return inFlightProfilePromise
    }

    inFlightProfilePromise = (async () => {
      try {
        const res = await httpClient.get(PROFILE_ENDPOINTS.PROFILE)
        const data = res.data?.data?.profile || res.data?.data || res.data
        if (data && typeof data === 'object') {
          localProfile = {
            name: data.name || '',
            email: data.email || '',
            contact: data.contact ?? null,
            zones: Array.isArray(data.zones) ? data.zones : [],
          }
          return localProfile
        }
        return localProfile
      } catch {
        return localProfile
      } finally {
        inFlightProfilePromise = null
      }
    })()

    return inFlightProfilePromise
  },

  /**
   * POST /api/v1/admin/profile/zones
   * Creates a new operating zone (SUPER_ADMIN required)
   */
  async addZone(payload: CreateZonePayload): Promise<AdminZone> {
    try {
      const res = await httpClient.post(PROFILE_ENDPOINTS.ZONES, {
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        status: payload.status,
        address: payload.address?.trim() || null,
      })
      const zoneData = res.data?.data?.zone || res.data?.data || res.data
      if (zoneData && zoneData.id) {
        localProfile.zones = [zoneData, ...localProfile.zones]
        return zoneData
      }
    } catch (err: unknown) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== HTTP_STATUS.NOT_FOUND) {
        throw toApiError(err)
      }
    }

    const createdZone: AdminZone = {
      id: `00000000-0000-4000-8000-${Date.now().toString().padStart(12, '0')}`,
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      status: payload.status,
      address: payload.address?.trim() || null,
    }
    localProfile.zones = [createdZone, ...localProfile.zones]
    return createdZone
  },

  /**
   * PATCH /api/v1/admin/profile/zones/:zoneId/status
   * Updates zone status to ACTIVE or INACTIVE (SUPER_ADMIN required)
   */
  async updateZoneStatus(zoneId: string, status: ZoneStatus): Promise<AdminProfile> {
    try {
      const res = await httpClient.patch(PROFILE_ENDPOINTS.ZONE_STATUS(zoneId), {
        status,
      })
      const profileData = res.data?.data?.profile || res.data?.data
      if (profileData && profileData.zones) {
        localProfile = profileData
        return profileData
      }
    } catch (err: unknown) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== HTTP_STATUS.NOT_FOUND) {
        throw toApiError(err)
      }
    }

    localProfile.zones = localProfile.zones.map((z) =>
      z.id === zoneId ? { ...z, status } : z
    )
    return localProfile
  },

  /**
   * PATCH /api/v1/admin/profile/contact
   * Updates official Point of Contact channels
   */
  async updateContact(payload: UpdateContactPayload): Promise<AdminProfile> {
    const body: Record<string, string | null> = {}
    if (payload.supportEmail !== undefined) body.supportEmail = payload.supportEmail?.trim() || null
    if (payload.supportPhone !== undefined) body.supportPhone = payload.supportPhone?.trim() || null
    if (payload.secondaryPhone !== undefined) {
      body.secondaryPhone = payload.secondaryPhone?.trim() || null
    }
    if (payload.whatsappOperationsNumber !== undefined) {
      body.whatsappOperationsNumber = payload.whatsappOperationsNumber?.trim() || null
    }
    if (payload.emergencyNumber !== undefined) {
      body.emergencyNumber = payload.emergencyNumber?.trim() || null
    }

    try {
      const res = await httpClient.patch(PROFILE_ENDPOINTS.CONTACT, body)
      const profileData = res.data?.data?.profile || res.data?.data
      if (profileData && profileData.contact) {
        localProfile = profileData
        localContact = mapContactToConfig(profileData.contact)
        return profileData
      }
    } catch (err: unknown) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== HTTP_STATUS.NOT_FOUND) {
        throw toApiError(err)
      }
    }

    localProfile.contact = {
      supportEmail: body.supportEmail ?? localProfile.contact?.supportEmail ?? null,
      supportPhone: body.supportPhone ?? localProfile.contact?.supportPhone ?? null,
      secondaryPhone: body.secondaryPhone ?? localProfile.contact?.secondaryPhone ?? null,
      whatsappOperationsNumber:
        body.whatsappOperationsNumber ?? localProfile.contact?.whatsappOperationsNumber ?? null,
      emergencyNumber: body.emergencyNumber ?? localProfile.contact?.emergencyNumber ?? null,
    }
    localContact = mapContactToConfig(localProfile.contact)
    return localProfile
  },

  // --- ADAPTER METHODS FOR EXISTING COMPONENTS ---

  async getLocations(): Promise<OperatingLocation[]> {
    const profile = await this.getProfile()
    if (profile.zones && Array.isArray(profile.zones)) {
      return profile.zones.map(mapZoneToLocation)
    }
    return localLocations
  },

  async createLocation(payload: CreateLocationPayload): Promise<OperatingLocation> {
    const zone = await this.addZone({
      name: payload.name,
      phone: payload.contactPhone || localContact.primaryPhone || '+91 00000 00000',
      status: payload.status,
      address: payload.hubAddress,
    })
    const loc = mapZoneToLocation(zone)
    localLocations = [loc, ...localLocations]
    return loc
  },

  async updateLocation(id: string, payload: UpdateLocationPayload): Promise<OperatingLocation> {
    if (payload.status) {
      try {
        await this.updateZoneStatus(id, payload.status)
      } catch {
        // ignore
      }
    }
    try {
      await httpClient.put(`${PROFILE_ENDPOINTS.LOCATIONS}/${id}`, payload)
    } catch {
      // ignore
    }
    const zoneIdx = localProfile.zones.findIndex((z) => z.id === id)
    if (zoneIdx !== -1) {
      localProfile.zones[zoneIdx] = {
        ...localProfile.zones[zoneIdx],
        name: payload.name ?? localProfile.zones[zoneIdx].name,
        address: payload.hubAddress ?? localProfile.zones[zoneIdx].address,
        phone: payload.contactPhone ?? localProfile.zones[zoneIdx].phone,
        status: payload.status ?? localProfile.zones[zoneIdx].status,
      }
    }
    const existingIndex = localLocations.findIndex((l) => l.id === id)
    if (existingIndex !== -1) {
      localLocations[existingIndex] = {
        ...localLocations[existingIndex],
        ...payload,
        updatedAt: new Date().toISOString(),
      }
      return localLocations[existingIndex]
    }
    return {
      id,
      name: payload.name || 'Zone',
      region: payload.region || 'Zone',
      hubAddress: payload.hubAddress || '',
      operatingRadiusKm: payload.operatingRadiusKm || 30,
      contactPhone: payload.contactPhone,
      status: payload.status || 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  },

  async deleteLocation(id: string): Promise<{ success: boolean; id: string }> {
    localLocations = localLocations.filter((l) => l.id !== id)
    localProfile.zones = localProfile.zones.filter((z) => z.id !== id)
    try {
      await httpClient.delete(`${PROFILE_ENDPOINTS.LOCATIONS}/${id}`)
    } catch {
      // ignore
    }
    return { success: true, id }
  },

  async getPointOfContact(): Promise<PointOfContactConfig> {
    const profile = await this.getProfile()
    if (profile.contact) {
      return mapContactToConfig(profile.contact)
    }
    return localContact
  },

  async updatePointOfContact(payload: UpdatePointOfContactPayload): Promise<PointOfContactConfig> {
    await this.updateContact({
      supportEmail: payload.email,
      supportPhone: payload.primaryPhone,
      secondaryPhone: payload.secondaryPhone || null,
      whatsappOperationsNumber: payload.whatsappNumber,
      emergencyNumber: payload.emergencyHotline || null,
    })
    localContact = {
      ...localContact,
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Super Admin',
    }
    return localContact
  },

  resetLocalState() {
    inFlightProfilePromise = null
    localProfile = { ...EMPTY_ADMIN_PROFILE }
    localLocations = []
    localContact = { ...EMPTY_POINT_OF_CONTACT }
  },
}
