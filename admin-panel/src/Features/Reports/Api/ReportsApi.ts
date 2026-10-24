import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { REPORT_ENDPOINTS } from './Endpoints'
import {
  REFERENCE_BILLING_ISSUES,
  REFERENCE_DRIVER_DELAYS,
  REFERENCE_CLIENT_PERFORMANCE,
  REFERENCE_DRIVER_PAYOUTS,
  REFERENCE_TRIPS_SUMMARY,
  REFERENCE_ORDERS_SUMMARY,
  REFERENCE_DRIVER_WORK_ACTIVITY,
} from './ReferenceReports'
import type {
  BillingIssuesReportResponse,
  BillingIssuesQueryParams,
  DriverDelaysReportResponse,
  DriverDelaysQueryParams,
  ClientPerformanceReportResponse,
  ClientPerformanceQueryParams,
  DriverPayoutReportResponse,
  DriverPayoutQueryParams,
  TripsSummaryReportResponse,
  OrdersSummaryReportResponse,
  OrdersSummaryQueryParams,
  DriverWorkActivityReportResponse,
  DriverWorkActivityQueryParams,
} from '../Types'

function isOfflineOr404(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    const s = err.response?.status
    return s === 404 || s === 502 || s === 503 || err.code === 'ERR_NETWORK' || !err.response
  }
  const status =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { status?: number; statusCode?: number })?.statusCode
  return status === 404 || status === 502 || status === 503
}

export const reportsApi = {
  // 1. Billing Issues & Discrepancies
  getBillingIssues: async (params?: BillingIssuesQueryParams): Promise<BillingIssuesReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.BILLING_ISSUES, { params })
      return res.data?.data || res.data || REFERENCE_BILLING_ISSUES
    } catch (err) {
      if (isOfflineOr404(err)) {
        let items = [...REFERENCE_BILLING_ISSUES.items]
        if (params?.issueType && params.issueType !== 'ALL') {
          items = items.filter((it) => it.issueType === params.issueType)
        }
        if (params?.minVariance) {
          items = items.filter((it) => it.varianceAmount >= (params.minVariance || 0))
        }
        return {
          ...REFERENCE_BILLING_ISSUES,
          items,
          pagination: {
            ...REFERENCE_BILLING_ISSUES.pagination,
            total: items.length,
          },
        }
      }
      throw toApiError(err)
    }
  },

  // 2. Driver Delay & SLA Breaches
  getDriverDelays: async (params?: DriverDelaysQueryParams): Promise<DriverDelaysReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_DELAYS, { params })
      return res.data?.data || res.data || REFERENCE_DRIVER_DELAYS
    } catch (err) {
      if (isOfflineOr404(err)) {
        let items = [...REFERENCE_DRIVER_DELAYS.items]
        if (params?.severity && params.severity !== 'ALL') {
          items = items.filter((it) => it.severity === params.severity)
        }
        if (params?.hasIncident !== undefined) {
          items = items.filter((it) => it.hasCorrelatedIncident === params.hasIncident)
        }
        return {
          ...REFERENCE_DRIVER_DELAYS,
          items,
          pagination: {
            ...REFERENCE_DRIVER_DELAYS.pagination,
            total: items.length,
          },
        }
      }
      throw toApiError(err)
    }
  },

  // 3. Client Performance & Volumes
  getClientPerformance: async (params?: ClientPerformanceQueryParams): Promise<ClientPerformanceReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.CLIENT_PERFORMANCE, { params })
      return res.data?.data || res.data || REFERENCE_CLIENT_PERFORMANCE
    } catch (err) {
      if (isOfflineOr404(err)) {
        let items = [...REFERENCE_CLIENT_PERFORMANCE.items]
        if (params?.minOrders) {
          items = items.filter((it) => it.totalOrders >= (params.minOrders || 0))
        }
        return {
          ...REFERENCE_CLIENT_PERFORMANCE,
          items,
          pagination: {
            ...REFERENCE_CLIENT_PERFORMANCE.pagination,
            total: items.length,
          },
        }
      }
      throw toApiError(err)
    }
  },

  // 4. Driver Payout & Earnings
  getDriverPayouts: async (params?: DriverPayoutQueryParams): Promise<DriverPayoutReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_PAYOUTS, { params })
      return res.data?.data || res.data || REFERENCE_DRIVER_PAYOUTS
    } catch (err) {
      if (isOfflineOr404(err)) {
        let items = [...REFERENCE_DRIVER_PAYOUTS.items]
        if (params?.payoutStatus && params.payoutStatus !== 'ALL') {
          items = items.filter((it) => it.payoutStatus === params.payoutStatus)
        }
        return {
          ...REFERENCE_DRIVER_PAYOUTS,
          items,
          pagination: {
            ...REFERENCE_DRIVER_PAYOUTS.pagination,
            total: items.length,
          },
        }
      }
      throw toApiError(err)
    }
  },

  // 5. Central Operational Trip Dashboard (Overview)
  getTripsSummary: async (date?: string): Promise<TripsSummaryReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.TRIPS_SUMMARY, { params: { date } })
      return res.data?.data || res.data || REFERENCE_TRIPS_SUMMARY
    } catch (err) {
      if (isOfflineOr404(err)) {
        return REFERENCE_TRIPS_SUMMARY
      }
      throw toApiError(err)
    }
  },

  // 6. Orders Summary & Channels
  getOrdersSummary: async (params?: OrdersSummaryQueryParams): Promise<OrdersSummaryReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.ORDERS_SUMMARY, { params })
      return res.data?.data || res.data || REFERENCE_ORDERS_SUMMARY
    } catch (err) {
      if (isOfflineOr404(err)) {
        return REFERENCE_ORDERS_SUMMARY
      }
      throw toApiError(err)
    }
  },

  // 7. Driver Staff Work & Shift Activity
  getDriverWorkActivity: async (params?: DriverWorkActivityQueryParams): Promise<DriverWorkActivityReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_WORK_ACTIVITY, { params })
      return res.data?.data || res.data || REFERENCE_DRIVER_WORK_ACTIVITY
    } catch (err) {
      if (isOfflineOr404(err)) {
        let items = [...REFERENCE_DRIVER_WORK_ACTIVITY.items]
        if (params?.vehicleType) {
          items = items.filter((it) => it.vehicleType.toLowerCase().includes(params.vehicleType!.toLowerCase()))
        }
        return {
          ...REFERENCE_DRIVER_WORK_ACTIVITY,
          items,
          pagination: {
            ...REFERENCE_DRIVER_WORK_ACTIVITY.pagination,
            total: items.length,
          },
        }
      }
      throw toApiError(err)
    }
  },
}
