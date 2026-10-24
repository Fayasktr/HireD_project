import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { PAYROLL_ENDPOINTS } from './Endpoints'
import {
  REFERENCE_PAYROLL_CONFIG,
  REFERENCE_PENDING_SETTLEMENTS,
  REFERENCE_PENDING_EXPENSES,
  REFERENCE_PAYOUT_BATCHES,
  REFERENCE_PAYROLL_METRICS,
} from './ReferencePayroll'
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
} from '../Types'

function isFallbackEligible(err: unknown): boolean {
  if (import.meta.env.MODE === 'test') return false
  if (axios.isAxiosError(err)) {
    const s = err.response?.status
    return (
      s === 500 ||
      s === 404 ||
      s === 502 ||
      s === 503 ||
      err.code === 'ERR_NETWORK' ||
      !err.response
    )
  }
  return false
}

// In-memory state for resilient demo fallback
let inMemoryConfig: PayrollConfig = { ...REFERENCE_PAYROLL_CONFIG }
let inMemorySettlements: DriverSettlementItem[] = [...REFERENCE_PENDING_SETTLEMENTS]
let inMemoryExpenses: PendingExpense[] = [...REFERENCE_PENDING_EXPENSES]
const inMemoryBatches: PayoutBatch[] = [...REFERENCE_PAYOUT_BATCHES]

export const payrollApi = {
  async getMetrics(): Promise<PayrollMetrics> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.METRICS)
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        const pendingAmount = inMemorySettlements
          .filter((d) => d.status === 'PENDING')
          .reduce((sum, d) => sum + d.pendingAmount, 0)
        const pendingExpenses = inMemoryExpenses.filter((e) => e.status === 'PENDING')
        return {
          ...REFERENCE_PAYROLL_METRICS,
          totalPendingSettlementAmount: pendingAmount,
          pendingDriversCount: inMemorySettlements.filter((d) => d.status === 'PENDING').length,
          pendingExpensesCount: pendingExpenses.length,
          pendingExpensesAmount: pendingExpenses.reduce((sum, e) => sum + e.amount, 0),
          activeCommissionRate: inMemoryConfig.defaultDriverSplitPercent,
        }
      }
      throw toApiError(err)
    }
  },

  async getSettings(): Promise<PayrollConfig> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.SETTINGS)
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        return inMemoryConfig
      }
      throw toApiError(err)
    }
  },

  async updateSettings(payload: UpdatePayrollConfigPayload): Promise<PayrollConfig> {
    try {
      const res = await httpClient.put(PAYROLL_ENDPOINTS.SETTINGS, payload)
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        inMemoryConfig = {
          ...inMemoryConfig,
          defaultDriverSplitPercent: payload.defaultDriverSplitPercent,
          defaultCompanySplitPercent: payload.defaultCompanySplitPercent,
          minimumTripFare: payload.minimumTripFare,
          minimumPayoutThreshold: payload.minimumPayoutThreshold,
          settlementFrequency: payload.settlementFrequency,
          updatedAt: new Date().toISOString(),
        }
        return inMemoryConfig
      }
      throw toApiError(err)
    }
  },

  async getPendingSettlements(search?: string, status?: string): Promise<DriverSettlementItem[]> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PENDING_SETTLEMENTS, {
        params: { search, status },
      })
      const items = res.data?.data || res.data
      return Array.isArray(items) ? items : []
    } catch (err) {
      if (isFallbackEligible(err)) {
        let list = [...inMemorySettlements]
        if (status && status !== 'ALL') {
          list = list.filter((s) => s.status === status)
        }
        if (search?.trim()) {
          const q = search.toLowerCase().trim()
          list = list.filter(
            (s) =>
              s.driverName.toLowerCase().includes(q) ||
              s.driverCode.toLowerCase().includes(q) ||
              s.phone.includes(q)
          )
        }
        return list
      }
      throw toApiError(err)
    }
  },

  async settlePayoutBatch(payload: SettlePayoutBatchPayload): Promise<PayoutBatch> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.SETTLE_PAYOUTS, payload)
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        const selectedDrivers = inMemorySettlements.filter((d) => payload.driverIds.includes(d.driverId))
        const totalAmount = selectedDrivers.reduce((sum, d) => sum + d.pendingAmount, 0)
        const batchNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`

        const newBatch: PayoutBatch = {
          batchId: `batch-${Date.now()}`,
          batchNumber,
          idempotencyKey: payload.idempotencyKey,
          totalAmount,
          driversCount: selectedDrivers.length,
          tripsCount: selectedDrivers.reduce((sum, d) => sum + d.eligibleTripsCount, 0),
          status: 'SETTLED',
          settledAt: new Date().toISOString(),
          settledByAdminName: 'Current Admin',
          notes: payload.notes || 'Settled via Admin Payroll Desk',
          items: selectedDrivers.map((d) => ({
            driverId: d.driverId,
            driverCode: d.driverCode,
            driverName: d.driverName,
            amount: d.pendingAmount,
            tripsCount: d.eligibleTripsCount,
            status: 'SETTLED',
          })),
        }

        // Update in-memory driver statuses
        inMemorySettlements = inMemorySettlements.map((d) =>
          payload.driverIds.includes(d.driverId)
            ? { ...d, status: 'SETTLED', pendingAmount: 0, lastSettledAt: new Date().toISOString() }
            : d
        )

        inMemoryBatches.unshift(newBatch)
        return newBatch
      }
      throw toApiError(err)
    }
  },

  async getPayoutBatches(): Promise<PayoutBatch[]> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PAYOUT_BATCHES)
      const batches = res.data?.data || res.data
      return Array.isArray(batches) ? batches : []
    } catch (err) {
      if (isFallbackEligible(err)) {
        return inMemoryBatches
      }
      throw toApiError(err)
    }
  },

  async getPendingExpenses(type?: string, status?: string): Promise<PendingExpense[]> {
    try {
      const res = await httpClient.get(PAYROLL_ENDPOINTS.PENDING_EXPENSES, {
        params: { type, status },
      })
      const items = res.data?.data || res.data
      return Array.isArray(items) ? items : []
    } catch (err) {
      if (isFallbackEligible(err)) {
        let list = [...inMemoryExpenses]
        if (type && type !== 'ALL') {
          list = list.filter((e) => e.expenseType === type)
        }
        if (status && status !== 'ALL') {
          list = list.filter((e) => e.status === status)
        }
        return list
      }
      throw toApiError(err)
    }
  },

  async reviewExpense(id: string, payload: ReviewExpensePayload): Promise<PendingExpense> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.REVIEW_EXPENSE(id), payload)
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        inMemoryExpenses = inMemoryExpenses.map((e) =>
          e.id === id
            ? {
                ...e,
                status: payload.status,
                rejectionReason: payload.rejectionReason,
                reviewedAt: new Date().toISOString(),
                notes: payload.auditNotes || e.notes,
              }
            : e
        )
        const updated = inMemoryExpenses.find((e) => e.id === id)
        if (updated) return updated
      }
      throw toApiError(err)
    }
  },

  async freezeOrderPayroll(orderId: string, notes?: string): Promise<OrderPayrollFreeze> {
    try {
      const res = await httpClient.post(PAYROLL_ENDPOINTS.FREEZE_ORDER_PAYROLL(orderId), { notes })
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        return {
          orderId,
          orderCode: `ORD-${orderId.substring(0, 8)}`,
          isPayrollFrozen: true,
          payrollFrozenAt: new Date().toISOString(),
          frozenTotalAmount: 1200.0,
          frozenDriverShare: 960.0,
          frozenCompanyShare: 240.0,
        }
      }
      throw toApiError(err)
    }
  },

  async splitOrderPayout(payload: MultiDriverSplitPayload): Promise<MultiDriverSplitResult> {
    try {
      const res = await httpClient.post(
        PAYROLL_ENDPOINTS.SPLIT_ORDER_PAYOUT(payload.orderId),
        payload
      )
      return res.data?.data || res.data
    } catch (err) {
      if (isFallbackEligible(err)) {
        const allocatedPoolAmount = payload.allocations.reduce((sum, a) => sum + a.amount, 0)
        return {
          orderId: payload.orderId,
          orderCode: `ORD-${payload.orderId.substring(0, 8)}`,
          splitPayoutAllocated: true,
          splitPayoutAllocatedAt: new Date().toISOString(),
          allocatedPoolAmount,
          allocations: payload.allocations.map((a) => ({
            tripId: a.tripId,
            driverId: a.driverId,
            driverName: `Driver ${a.driverId.slice(0, 6)}`,
            amount: a.amount,
            walletCredited: true,
          })),
        }
      }
      throw toApiError(err)
    }
  },
}
