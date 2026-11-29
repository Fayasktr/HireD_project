import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { B2C_ENDPOINTS } from './Endpoints'
import type {
  B2CPackage,
  B2CPackageMutationResult,
  CreateB2CPackageInput,
  UpdateB2CPackageInput,
  CreateB2CTripInput,
  B2COtpLinkResponse,
  B2CInvoiceResponse,
  Trip,
} from '../Types'
import { normalizeTrip } from './TripsApi'

export const b2cApi = {
  // B2C Packages
  async listPackages(includeInactive = false): Promise<B2CPackage[]> {
    try {
      const res = await httpClient.get<{ success: boolean; data: B2CPackage[] }>(
        B2C_ENDPOINTS.PACKAGES,
        { params: { includeInactive } }
      )
      return res.data?.data || []
    } catch (error) {
      throw toApiError(error)
    }
  },

  async createPackage(input: CreateB2CPackageInput): Promise<B2CPackageMutationResult> {
    try {
      const res = await httpClient.post<{ success: boolean; data: B2CPackageMutationResult }>(
        B2C_ENDPOINTS.PACKAGES,
        input
      )
      return res.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  async updatePackage(id: string, input: UpdateB2CPackageInput): Promise<B2CPackageMutationResult> {
    try {
      const res = await httpClient.put<{ success: boolean; data: B2CPackageMutationResult }>(
        B2C_ENDPOINTS.PACKAGE(id),
        input
      )
      return res.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  // B2C Trips
  async createB2CTrip(input: CreateB2CTripInput): Promise<Trip> {
    try {
      const res = await httpClient.post<{ success: boolean; data: unknown }>(
        B2C_ENDPOINTS.TRIPS,
        input
      )
      const data = res.data?.data
      return normalizeTrip(data)
    } catch (error) {
      throw toApiError(error)
    }
  },

  async listB2CTrips(
    page = 1,
    limit = 20
  ): Promise<{ items: Trip[]; total: number; page: number; limit: number }> {
    try {
      const res = await httpClient.get<{
        success: boolean
        data: { items: unknown[]; total: number; page: number; limit: number }
      }>(B2C_ENDPOINTS.TRIPS, {
        params: { page, limit },
      })
      const result = res.data?.data
      const rawItems = result?.items || []
      return {
        items: rawItems.map((item) => {
          const rec = item as Record<string, unknown>
          if (rec && typeof rec === 'object' && rec.trip && typeof rec.trip === 'object') {
            return normalizeTrip({ ...(rec.trip as Record<string, unknown>), b2cDetail: rec })
          }
          return normalizeTrip(item)
        }),
        total: result?.total ?? rawItems.length,
        page: result?.page ?? page,
        limit: result?.limit ?? limit,
      }
    } catch (error) {
      throw toApiError(error)
    }
  },

  async getOtpLink(tripId: string): Promise<B2COtpLinkResponse> {
    try {
      const res = await httpClient.get<{ success: boolean; data: B2COtpLinkResponse }>(
        B2C_ENDPOINTS.OTP_LINK(tripId)
      )
      return res.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  async generateInvoice(tripId: string): Promise<B2CInvoiceResponse> {
    try {
      const res = await httpClient.post<{ success: boolean; data: B2CInvoiceResponse }>(
        B2C_ENDPOINTS.INVOICE(tripId)
      )
      return res.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },
}
