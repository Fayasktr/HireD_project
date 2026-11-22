import { OrderStatus } from './admin-orders.analytics.types.js';

export interface RegenerateOrderOtpDto {
  reason: string;
  notes?: string | null;
}

export interface RegenerateOrderOtpRepoInput {
  newOtp: string;
  adminId: string;
  reason: string;
  notes?: string | null;
  auditEntry: string;
  regeneratedAt: Date;
}

export interface RegenerateOrderOtpResult {
  orderId: string;
  orderCode: string;
  deliveryOtp: string;
  previousOtpInvalidated: boolean;
  regeneratedAt: string;
  regeneratedBy: string;
  reason: string;
  tripId: string | null;
  tripCode: string | null;
}

export type RegenerateOrderOtpResponseDto = RegenerateOrderOtpResult;

export interface OverrideOtpLockoutDto {
  telephoneVerified: boolean;
  receiverPhone: string;
  ticketReference?: string | null;
  notes: string;
}

export interface OverrideOtpLockoutRepoInput {
  adminId: string;
  receiverPhone: string;
  ticketReference?: string | null;
  notes: string;
  auditEntry: string;
  overriddenAt: Date;
}

export interface OverrideOtpLockoutResult {
  orderId: string;
  orderCode: string;
  lockoutOverridden: boolean;
  telephoneVerified: boolean;
  receiverPhone: string;
  ticketReference: string | null;
  overriddenAt: string;
  overriddenBy: string;
  tripId: string | null;
  tripCode: string | null;
}

export type OverrideOtpLockoutResponseDto = OverrideOtpLockoutResult;

export interface FreezeOrderPayrollDto {
  notes?: string | null;
}

export interface FreezeOrderPayrollResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  amount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  frozenDriverShare: number;
  frozenCompanyShare: number;
  isPayrollFrozen: boolean;
  payrollFrozenAt: string;
  payrollFrozenBy: string;
  notes: string | null;
}

export interface OrderPayrollFreezeDbRecord {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number | null;
  isPayrollFrozen: boolean;
  payrollFrozenAt: Date | null;
  payrollFrozenBy: string | null;
  frozenDriverShare: number | null;
  frozenCompanyShare: number | null;
  splitPayoutAllocated: boolean;
  notes: string | null;
  company: {
    id: string;
    companyName: string;
    driverSplitPercent: number;
    companySplitPercent: number;
  } | null;
}

export interface FreezeOrderPayrollRepoInput {
  adminId: string;
  frozenDriverShare: number;
  frozenCompanyShare: number;
  frozenAt: Date;
  auditNote: string;
}

export type FreezeOrderPayrollResult = FreezeOrderPayrollResponseDto;

export interface SplitPayoutAllocationItemDto {
  driverId: string;
  tripId: string;
  amount: number;
  notes?: string | null;
}

export interface SplitPayoutDto {
  allocations: SplitPayoutAllocationItemDto[];
  notes?: string | null;
}

export interface SplitPayoutAllocationResultItemDto {
  driverId: string;
  driverCode: string;
  driverName: string;
  tripId: string;
  tripCode: string;
  amount: number;
  payoutStatus: string;
  payoutCreditedAt: string;
  notes?: string | null;
}

export interface SplitPayoutResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  frozenDriverShare: number;
  totalAllocated: number;
  splitPayoutAllocated: boolean;
  allocatedAt: string;
  allocatedBy: string;
  allocations: SplitPayoutAllocationResultItemDto[];
  notes: string | null;
}

export interface OrderSplitPayoutTripDbRecord {
  id: string;
  code: string;
  driverId: string;
  parentTripId?: string | null;
  status: string;
  completedAt?: Date | null;
  walletCreditAmount?: number | null;
  payoutStatus?: string | null;
  notes?: string | null;
  closureNote?: string | null;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
  };
}

export interface OrderSplitPayoutDbRecord {
  id: string;
  code: string;
  status: OrderStatus;
  isPayrollFrozen: boolean;
  splitPayoutAllocated: boolean;
  frozenDriverShare: number | null;
  frozenCompanyShare: number | null;
  notes: string | null;
  fareAdjustmentNote: string | null;
  rootTrip: OrderSplitPayoutTripDbRecord | null;
  allTrips: OrderSplitPayoutTripDbRecord[];
}

export interface SplitPayoutAllocationRepoItem {
  tripId: string;
  driverId: string;
  amount: number;
  closureNote: string;
  setCompletedAt?: boolean;
  notes?: string | null;
}

export interface SplitPayoutRepoInput {
  adminId: string;
  allocatedAt: Date;
  auditNote: string;
  allocations: SplitPayoutAllocationRepoItem[];
}
