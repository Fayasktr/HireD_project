import type { TripPayoutHoldStatus } from '../types/driver-trips.types.js';

export type ParentPayoutStatus = 'NONE' | 'CREDITED' | 'DECIDED_BY_ADMIN' | string | null | undefined;

/** Whether settleVehicleChangeParent should skip recalculation (already paid). */
export function isVehicleChangeParentAlreadyCredited(input: {
  payoutBatchId?: string | null;
  payoutStatus?: ParentPayoutStatus;
}): boolean {
  return Boolean(input.payoutBatchId) || input.payoutStatus === 'CREDITED';
}

/** Parent hold when any child leg (or the closing leg) is pending review. */
export function resolveVehicleChangeParentHold(input: {
  legHoldStatuses: Array<TripPayoutHoldStatus | null | undefined>;
  closingLegHold: TripPayoutHoldStatus;
}): TripPayoutHoldStatus {
  const anyLegHeld = input.legHoldStatuses.some((status) => status === 'PENDING_REVIEW');
  return anyLegHeld || input.closingLegHold === 'PENDING_REVIEW' ? 'PENDING_REVIEW' : 'NONE';
}

/** Ledger credit only when parent settlement is clean (no pending leg holds). */
export function shouldCreditVehicleChangeParentWallet(effectiveHold: TripPayoutHoldStatus): boolean {
  return effectiveHold !== 'PENDING_REVIEW';
}
