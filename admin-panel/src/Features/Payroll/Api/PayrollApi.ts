import { HTTP_STATUS } from '@/Lib/Constants'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { PAYROLL_ENDPOINTS } from './Endpoints'
import type {
  PayrollConfig,
  UpdatePayrollConfigPayload,
  DriverSettlementItem,
  PayoutBatch,
  SettlePayoutBatchPayload,
  PendingExpense,
  ReviewExpensePayload,
  OrderPayrollFreeze,
  MultiDriverSplitPayload,
  MultiDriverSplitResult,
  PayrollMetrics,
  GetMonthlyPayoutsQueryParams,
  MonthlyDriverPayoutListResponse,
  MonthlyDriverPayoutDetail,
  SettleMonthlyPayoutPayload,
  HoldMonthlyPayoutPayload,
  DriverPayoutChart,
  UpdateDriverPayoutChartPayload,
  UpdateDriverPayoutChartResult,
} from '../Types'

export const payrollApi = {
  async getMetrics(): Promise<PayrollMetrics> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.METRICS)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getSettings(): Promise<PayrollConfig> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.SETTINGS)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateSettings(payload: UpdatePayrollConfigPayload): Promise<PayrollConfig> {
    try {
      const res = await httpClient.put(PAYROLL_ENDPOINTS.SETTINGS, payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getDriverPayoutChart(): Promise<DriverPayoutChart | null> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART)
      return res.data?.data === null ? null : (res.data?.data || res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateDriverPayoutChart(
    payload: UpdateDriverPayoutChartPayload
  ): Promise<UpdateDriverPayoutChartResult> {
    try {
      const res = await httpClient
        .put(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, payload)
        .catch(async (err) => {
          // If PUT is not supported or returns 404/405, fallback to POST as specified in PRD
          if (err?.response?.status === HTTP_STATUS.NOT_FOUND || err?.response?.status === HTTP_STATUS.METHOD_NOT_ALLOWED) {
            return httpClient.post(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, payload)
          }
          throw err
        })
      const data = res.data?.data || res.data
      return {
        chart: data?.chart || (data?.bands ? data : undefined),
        isPendingApproval: Boolean(res.data?.isPendingApproval || data?.isPendingApproval),
        message: res.data?.message || data?.message,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getPendingSettlements(
    paramsOrSearch?: string | { search?: string; status?: string },
    statusArg?: string
  ): Promise<DriverSettlementItem[]> {
    try {
      const params =
        typeof paramsOrSearch === 'string'
          ? { search: paramsOrSearch, status: statusArg }
          : paramsOrSearch
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PENDING_SETTLEMENTS, { params })
      const data = res.data?.data || res.data
      return Array.isArray(data) ? data : data?.items || []
    } catch (err) {
      throw toApiError(err)
    }
  },

  async settleBatch(payload: SettlePayoutBatchPayload): Promise<PayoutBatch> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.SETTLE_PAYOUTS, payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async settlePayoutBatch(payload: SettlePayoutBatchPayload): Promise<PayoutBatch> {
    return this.settleBatch(payload)
  },

  async getPayoutBatches(params?: { page?: number; limit?: number }): Promise<PayoutBatch[]> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PAYOUT_BATCHES, { params })
      const data = res.data?.data || res.data
      return Array.isArray(data) ? data : data?.items || []
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getPendingExpenses(type?: string, status?: string): Promise<PendingExpense[]> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PENDING_EXPENSES, {
        params: { type, status },
      })
      const data = res.data?.data || res.data
      return Array.isArray(data) ? data : data?.items || []
    } catch (err) {
      throw toApiError(err)
    }
  },

  async reviewExpense(
    expenseId: string,
    payload: ReviewExpensePayload
  ): Promise<PendingExpense> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.REVIEW_EXPENSE(expenseId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async freezeOrderPayroll(
    orderId: string,
    notes?: string
  ): Promise<OrderPayrollFreeze> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.FREEZE_ORDER_PAYROLL(orderId), { notes })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async allocateSplitPayout(
    orderId: string,
    payload: MultiDriverSplitPayload
  ): Promise<MultiDriverSplitResult> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.SPLIT_ORDER_PAYOUT(orderId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async splitOrderPayout(payload: MultiDriverSplitPayload): Promise<MultiDriverSplitResult> {
    return this.allocateSplitPayout(payload.orderId, payload)
  },

  // -----------------------------------------------------------
  // Monthly Driver Payouts
  // -----------------------------------------------------------

  async getMonthlyDriverPayouts(
    params?: GetMonthlyPayoutsQueryParams
  ): Promise<MonthlyDriverPayoutListResponse> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.MONTHLY_PAYOUTS.LIST, {
        params: {
          month: params?.month,
          search: params?.search,
          status: params?.status === 'ALL' ? undefined : params?.status,
          page: params?.page ?? 1,
          limit: params?.limit ?? 20,
        },
      })
      const body = res.data?.data || res.data
      if (body && Array.isArray(body.items)) {
        return body as MonthlyDriverPayoutListResponse
      }
      return {
        items: Array.isArray(body) ? body : [],
        pagination: body?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getMonthlyDriverPayoutDetail(
    driverId: string,
    month: string
  ): Promise<MonthlyDriverPayoutDetail> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.MONTHLY_PAYOUTS.DETAIL(driverId), {
        params: { month },
      })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async settleMonthlyDriverPayout(
    driverId: string,
    payload: SettleMonthlyPayoutPayload
  ): Promise<MonthlyDriverPayoutDetail> {
    try {
      const res = await httpClient.post(
        PAYROLL_ENDPOINTS.MONTHLY_PAYOUTS.SETTLE(driverId),
        payload
      )
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async holdMonthlyDriverPayout(
    driverId: string,
    payload: HoldMonthlyPayoutPayload
  ): Promise<MonthlyDriverPayoutDetail> {
    try {
      const res = await httpClient.post(
        PAYROLL_ENDPOINTS.MONTHLY_PAYOUTS.HOLD(driverId),
        payload
      )
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
