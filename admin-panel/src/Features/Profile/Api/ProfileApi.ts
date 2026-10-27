import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { PROFILE_ENDPOINTS } from './Endpoints'
import { REFERENCE_LOCATIONS, REFERENCE_POINT_OF_CONTACT } from './ReferenceProfile'
import type {
  OperatingLocation,
  CreateLocationPayload,
  UpdateLocationPayload,
  PointOfContactConfig,
  UpdatePointOfContactPayload,
} from '../Types'

// In-memory fallback persistence for seamless offline / mock resilience
let localLocations = [...REFERENCE_LOCATIONS]
let localContact: PointOfContactConfig = { ...REFERENCE_POINT_OF_CONTACT }

export const profileApi = {
  async getLocations(): Promise<OperatingLocation[]> {
    try {
      const res = await httpClient.get(PROFILE_ENDPOINTS.LOCATIONS)
      const data = res.data?.data || res.data
      if (Array.isArray(data)) {
        localLocations = data
        return data
      }
      return localLocations
    } catch {
      return localLocations
    }
  },

  async createLocation(payload: CreateLocationPayload): Promise<OperatingLocation> {
    try {
      const res = await httpClient.post(PROFILE_ENDPOINTS.LOCATIONS, payload)
      const data = res.data?.data || res.data
      if (data && data.id) {
        localLocations = [data, ...localLocations]
        return data
      }
    } catch (err) {
      // If endpoint doesn't exist on server, gracefully fallback to local store
      if ((err as { status?: number }).status && (err as { status?: number }).status !== 404) {
        throw toApiError(err)
      }
    }

    const newLoc: OperatingLocation = {
      id: `loc-${Date.now()}`,
      name: payload.name.trim(),
      region: payload.region.trim(),
      hubAddress: payload.hubAddress.trim(),
      operatingRadiusKm: Number(payload.operatingRadiusKm) || 25,
      contactPhone: payload.contactPhone?.trim(),
      status: payload.status,
      fleetCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    localLocations = [newLoc, ...localLocations]
    return newLoc
  },

  async updateLocation(id: string, payload: UpdateLocationPayload): Promise<OperatingLocation> {
    try {
      const res = await httpClient.put(PROFILE_ENDPOINTS.LOCATION(id), payload)
      const data = res.data?.data || res.data
      if (data && data.id) {
        localLocations = localLocations.map((l) => (l.id === id ? data : l))
        return data
      }
    } catch (err) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== 404) {
        throw toApiError(err)
      }
    }

    const existingIndex = localLocations.findIndex((l) => l.id === id)
    if (existingIndex === -1) {
      throw new Error(`Location with ID ${id} not found`)
    }

    const updated: OperatingLocation = {
      ...localLocations[existingIndex],
      ...payload,
      updatedAt: new Date().toISOString(),
    }
    localLocations[existingIndex] = updated
    return updated
  },

  async deleteLocation(id: string): Promise<{ success: boolean; id: string }> {
    try {
      await httpClient.delete(PROFILE_ENDPOINTS.LOCATION(id))
    } catch (err) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== 404) {
        throw toApiError(err)
      }
    }

    localLocations = localLocations.filter((l) => l.id !== id)
    return { success: true, id }
  },

  async getPointOfContact(): Promise<PointOfContactConfig> {
    try {
      const res = await httpClient.get(PROFILE_ENDPOINTS.CONTACT)
      const data = res.data?.data || res.data
      if (data && data.email) {
        localContact = { ...localContact, ...data }
        return localContact
      }
      return localContact
    } catch {
      return localContact
    }
  },

  async updatePointOfContact(payload: UpdatePointOfContactPayload): Promise<PointOfContactConfig> {
    try {
      const res = await httpClient.put(PROFILE_ENDPOINTS.CONTACT, payload)
      const data = res.data?.data || res.data
      if (data && data.email) {
        localContact = { ...data, updatedAt: new Date().toISOString() }
        return localContact
      }
    } catch (err) {
      if ((err as { status?: number }).status && (err as { status?: number }).status !== 404) {
        throw toApiError(err)
      }
    }

    localContact = {
      ...localContact,
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Super Admin',
    }
    return localContact
  },

  // Reset utility for tests
  resetLocalState() {
    localLocations = [...REFERENCE_LOCATIONS]
    localContact = { ...REFERENCE_POINT_OF_CONTACT }
  },
}
