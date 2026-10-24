import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { DRIVER_ENDPOINTS } from './DriverEndpoints'
import { REFERENCE_ONBOARDING_DRIVERS, REFERENCE_ROSTER_DRIVERS } from './ReferenceDrivers'
import { isVehicleTypeMatching } from '@/Features/Trips/Utils/DriverEligibility'
import type {
  Driver,
  DriverListParams,
  DriverListResponse,
  DriverOnboardingListResponse,
  RejectDocumentInput,
  SuspendDriverInput,
} from '../Types'

let localOnboardingDrivers: Driver[] = JSON.parse(JSON.stringify(REFERENCE_ONBOARDING_DRIVERS))
let localRosterDrivers: Driver[] = JSON.parse(JSON.stringify(REFERENCE_ROSTER_DRIVERS))

export function resetDriverTestStore(): void {
  localOnboardingDrivers = JSON.parse(JSON.stringify(REFERENCE_ONBOARDING_DRIVERS))
  localRosterDrivers = JSON.parse(JSON.stringify(REFERENCE_ROSTER_DRIVERS))
}

function is404OrNetwork(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    return (
      err.response?.status === 404 ||
      err.response?.status === 500 ||
      err.response?.status === 502 ||
      err.response?.status === 503 ||
      err.code === 'ERR_NETWORK' ||
      err.code === 'ECONNREFUSED' ||
      !err.response
    )
  }
  return false
}

export const driverApi = {
  getDrivers: async (params?: DriverListParams): Promise<DriverListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ROSTER, { params })
      const data = res.data?.data || res.data
      return {
        items: data?.items || [],
        pagination: data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 },
        summary: data?.summary || { totalDrivers: 0, activeCount: 0, suspendedCount: 0, inReviewCount: 0 },
      }
    } catch (err) {
      if (is404OrNetwork(err)) {
        let filtered = [...localRosterDrivers]
        const search = params?.search?.toLowerCase().trim()
        const status = params?.status?.toUpperCase().trim()
        const vehicleType = params?.vehicleType?.toUpperCase().trim()
        const page = params?.page || 1
        const limit = params?.limit || 10

        if (status && status !== 'ALL') {
          filtered = filtered.filter((d) => d.status === status)
        }

        if (vehicleType && vehicleType !== 'ALL') {
          filtered = filtered.filter((d) => isVehicleTypeMatching(d.vehicleType, vehicleType))
        }

        if (search) {
          filtered = filtered.filter(
            (d) =>
              d.driverCode.toLowerCase().includes(search) ||
              d.fullName.toLowerCase().includes(search) ||
              d.phone.includes(search) ||
              (d.vehicleNumber && d.vehicleNumber.toLowerCase().includes(search)) ||
              (d.district && d.district.toLowerCase().includes(search))
          )
        }

        const total = filtered.length
        const totalPages = Math.max(1, Math.ceil(total / limit))
        const startIndex = (page - 1) * limit
        const paginatedItems = filtered.slice(startIndex, startIndex + limit)

        const activeCount = localRosterDrivers.filter((d) => d.status === 'ACTIVE').length
        const suspendedCount = localRosterDrivers.filter((d) => d.status === 'SUSPENDED').length
        const inReviewCount = localOnboardingDrivers.filter((d) => d.status === 'PENDING_REVIEW').length

        return {
          items: paginatedItems,
          pagination: { page, limit, total, totalPages },
          summary: {
            totalDrivers: localRosterDrivers.length,
            activeCount,
            suspendedCount,
            inReviewCount,
          },
        }
      }
      throw toApiError(err)
    }
  },

  getOnboardingApplications: async (
    params?: DriverListParams
  ): Promise<DriverOnboardingListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ONBOARDING, { params })
      const data = res.data?.data || res.data
      return {
        items: data?.items || [],
        pagination: data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 },
        summary: data?.summary || {
          totalOnboarding: 0,
          pendingReview: 0,
          pendingOnboarding: 0,
          correctionsNeeded: 0,
          activatedCount: 0,
        },
      }
    } catch (err) {
      if (is404OrNetwork(err)) {
        // Admin only reviews drivers who completed mobile registration (exclude PENDING_ONBOARDING)
        let filtered = localOnboardingDrivers.filter((d) => d.status !== 'PENDING_ONBOARDING')
        const search = params?.search?.toLowerCase().trim()
        const status = params?.status?.toUpperCase().trim()
        const page = params?.page || 1
        const limit = params?.limit || 10

        if (status && status !== 'ALL') {
          if (status === 'CORRECTIONS') {
            filtered = filtered.filter((d) =>
              d.documents?.some((doc) => doc.status === 'REJECTED')
            )
          } else {
            filtered = filtered.filter((d) => d.status === status)
          }
        }

        if (search) {
          filtered = filtered.filter(
            (d) =>
              d.driverCode.toLowerCase().includes(search) ||
              d.fullName.toLowerCase().includes(search) ||
              d.phone.includes(search) ||
              (d.vehicleNumber && d.vehicleNumber.toLowerCase().includes(search))
          )
        }

        const total = filtered.length
        const totalPages = Math.max(1, Math.ceil(total / limit))
        const startIndex = (page - 1) * limit
        const paginatedItems = filtered.slice(startIndex, startIndex + limit)

        const pendingReview = localOnboardingDrivers.filter((d) => d.status === 'PENDING_REVIEW').length
        const pendingOnboarding = localOnboardingDrivers.filter((d) => d.status === 'PENDING_ONBOARDING').length
        const correctionsNeeded = localOnboardingDrivers.filter((d) =>
          d.documents?.some((doc) => doc.status === 'REJECTED')
        ).length
        const activatedCount = localRosterDrivers.filter((d) => d.status === 'ACTIVE').length

        return {
          items: paginatedItems,
          pagination: { page, limit, total, totalPages },
          summary: {
            totalOnboarding: localOnboardingDrivers.length,
            pendingReview,
            pendingOnboarding,
            correctionsNeeded,
            activatedCount,
          },
        }
      }
      throw toApiError(err)
    }
  },

  getDriverById: async (id: string): Promise<Driver> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BY_ID(id))
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const found =
          localOnboardingDrivers.find((d) => d.id === id) ||
          localRosterDrivers.find((d) => d.id === id)
        if (!found) {
          throw new Error('Driver not found', { cause: err })
        }
        return found
      }
      throw toApiError(err)
    }
  },

  approveDocument: async (
    driverId: string,
    documentType: string,
    side: string
  ): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.APPROVE_DOCUMENT(driverId), {
        documentType,
        side,
      })
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const target = localOnboardingDrivers.find((d) => d.id === driverId)
        if (!target) {
          throw new Error('Driver application not found', { cause: err })
        }

        const updatedDocs = (target.documents || []).map((doc) => {
          if (doc.documentType === documentType && doc.side === side) {
            return {
              ...doc,
              status: 'APPROVED' as const,
              reviewedAt: new Date().toISOString(),
              rejectionReason: null,
            }
          }
          return doc
        })

        const updatedDriver: Driver = {
          ...target,
          documents: updatedDocs,
          updatedAt: new Date().toISOString(),
        }

        localOnboardingDrivers = localOnboardingDrivers.map((d) =>
          d.id === driverId ? updatedDriver : d
        )
        return updatedDriver
      }
      throw toApiError(err)
    }
  },

  rejectDocument: async (payload: RejectDocumentInput): Promise<Driver> => {
    try {
      const res = await httpClient.post(
        DRIVER_ENDPOINTS.REJECT_DOCUMENT(payload.driverId),
        payload
      )
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const target = localOnboardingDrivers.find((d) => d.id === payload.driverId)
        if (!target) {
          throw new Error('Driver application not found', { cause: err })
        }

        const updatedDocs = (target.documents || []).map((doc) => {
          if (doc.documentType === payload.documentType && doc.side === payload.side) {
            return {
              ...doc,
              status: 'REJECTED' as const,
              reviewedAt: new Date().toISOString(),
              rejectionReason: payload.rejectionReason.trim(),
            }
          }
          return doc
        })

        const updatedDriver: Driver = {
          ...target,
          documents: updatedDocs,
          updatedAt: new Date().toISOString(),
        }

        localOnboardingDrivers = localOnboardingDrivers.map((d) =>
          d.id === payload.driverId ? updatedDriver : d
        )
        return updatedDriver
      }
      throw toApiError(err)
    }
  },

  activateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.ACTIVATE_DRIVER(driverId))
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const target = localOnboardingDrivers.find((d) => d.id === driverId)
        if (!target) {
          throw new Error('Driver application not found', { cause: err })
        }

        // Validate all 6 documents are approved
        const allApproved =
          target.documents &&
          target.documents.length === 6 &&
          target.documents.every((d) => d.status === 'APPROVED')

        if (!allApproved) {
          throw new Error('Cannot activate driver: All 6 required documents must be approved first.', { cause: err })
        }

        const activatedDriver: Driver = {
          ...target,
          status: 'ACTIVE',
          rating: target.rating || 4.8,
          totalTrips: target.totalTrips || 0,
          walletBalance: target.walletBalance || 0,
          isOnline: false,
          updatedAt: new Date().toISOString(),
        }

        localOnboardingDrivers = localOnboardingDrivers.filter((d) => d.id !== driverId)
        localRosterDrivers = [activatedDriver, ...localRosterDrivers]
        return activatedDriver
      }
      throw toApiError(err)
    }
  },

  suspendDriver: async (driverId: string, payload: SuspendDriverInput): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUSPEND_DRIVER(driverId), payload)
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const target = localRosterDrivers.find((d) => d.id === driverId)
        if (!target) {
          throw new Error('Driver not found in fleet roster', { cause: err })
        }

        if (!payload.reason || payload.reason.trim().length < 10) {
          throw new Error('A mandatory suspension audit reason of at least 10 characters is required.', { cause: err })
        }

        const suspendedDriver: Driver = {
          ...target,
          status: 'SUSPENDED',
          isOnline: false,
          suspensionReason: payload.reason.trim(),
          suspendedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }

        localRosterDrivers = localRosterDrivers.map((d) =>
          d.id === driverId ? suspendedDriver : d
        )
        return suspendedDriver
      }
      throw toApiError(err)
    }
  },

  reactivateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.REACTIVATE_DRIVER(driverId))
      return res.data?.data || res.data
    } catch (err) {
      if (is404OrNetwork(err)) {
        const target = localRosterDrivers.find((d) => d.id === driverId)
        if (!target) {
          throw new Error('Driver not found in fleet roster', { cause: err })
        }

        const reactivatedDriver: Driver = {
          ...target,
          status: 'ACTIVE',
          suspensionReason: null,
          suspendedAt: null,
          updatedAt: new Date().toISOString(),
        }

        localRosterDrivers = localRosterDrivers.map((d) =>
          d.id === driverId ? reactivatedDriver : d
        )
        return reactivatedDriver
      }
      throw toApiError(err)
    }
  },
}
