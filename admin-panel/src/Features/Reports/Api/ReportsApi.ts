import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { REPORT_ENDPOINTS } from './Endpoints'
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

export const reportsApi = {
  // 1. Billing Issues & Discrepancies
  getBillingIssues: async (params?: BillingIssuesQueryParams): Promise<BillingIssuesReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.BILLING_ISSUES, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 2. Driver Delay & SLA Breaches
  getDriverDelays: async (params?: DriverDelaysQueryParams): Promise<DriverDelaysReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_DELAYS, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 3. Client Performance & Volumes
  getClientPerformance: async (params?: ClientPerformanceQueryParams): Promise<ClientPerformanceReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.CLIENT_PERFORMANCE, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 4. Driver Payout & Earnings
  getDriverPayouts: async (params?: DriverPayoutQueryParams): Promise<DriverPayoutReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_PAYOUTS, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 5. Central Operational Trip Dashboard (Overview)
  getTripsSummary: async (date?: string): Promise<TripsSummaryReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.TRIPS_SUMMARY, {
        params: date ? { date } : undefined,
      })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 6. Orders Summary & Intake Source
  getOrdersSummary: async (params?: OrdersSummaryQueryParams): Promise<OrdersSummaryReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.ORDERS_SUMMARY, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  // 7. Driver Work Activity & Shift Report
  getDriverWorkActivity: async (params?: DriverWorkActivityQueryParams): Promise<DriverWorkActivityReportResponse> => {
    try {
      const res = await httpClient.get(REPORT_ENDPOINTS.DRIVER_WORK_ACTIVITY, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
