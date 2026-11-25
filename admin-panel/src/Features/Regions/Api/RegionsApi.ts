import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { REGION_ENDPOINTS } from './Endpoints'
import type {
  Region,
  ListRegionsQuery,
  RegionListResponse,
  CreateRegionPayload,
  UpdateRegionPayload,
} from '../Types'

export const RegionsApi = {
  async getRegions(params?: ListRegionsQuery): Promise<RegionListResponse> {
    try {
      const res = await httpClient.get(REGION_ENDPOINTS.REGIONS, { params })
      const payload = res.data?.data || res.data
      return {
        items: Array.isArray(payload?.items) ? payload.items : [],
        page: Number(payload?.page || 1),
        limit: Number(payload?.limit || 20),
        total: Number(payload?.total || 0),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getRegionById(id: string): Promise<Region> {
    try {
      const res = await httpClient.get(REGION_ENDPOINTS.REGION(id))
      const payload = res.data?.data || res.data
      return payload as Region
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createRegion(payload: CreateRegionPayload): Promise<Region> {
    try {
      const body: Record<string, unknown> = {
        name: payload.name.trim(),
        isActive: payload.isActive ?? true,
      }
      if (payload.code) {
        body.code = payload.code.trim().toUpperCase()
      }

      const res = await httpClient.post(REGION_ENDPOINTS.REGIONS, body)
      const data = res.data?.data || res.data
      return data as Region
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateRegion(id: string, payload: UpdateRegionPayload): Promise<Region> {
    try {
      const body: Record<string, unknown> = {}
      if (payload.name !== undefined) body.name = payload.name.trim()
      if (payload.code !== undefined) body.code = payload.code.trim().toUpperCase()
      if (payload.isActive !== undefined) body.isActive = payload.isActive

      const res = await httpClient.patch(REGION_ENDPOINTS.REGION(id), body)
      const data = res.data?.data || res.data
      return data as Region
    } catch (err) {
      throw toApiError(err)
    }
  },
}
