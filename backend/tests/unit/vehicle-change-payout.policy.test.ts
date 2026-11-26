import { describe, expect, it } from 'vitest';
import {
  isVehicleChangeParentAlreadyCredited,
  resolveVehicleChangeParentHold,
  shouldCreditVehicleChangeParentWallet,
} from '@modules/driver-trips/services/vehicle-change-payout.policy.js';

describe('vehicle-change-payout.policy', () => {
  it('does not treat DECIDED_BY_ADMIN from a held leg as already credited', () => {
    expect(
      isVehicleChangeParentAlreadyCredited({
        payoutBatchId: null,
        payoutStatus: 'DECIDED_BY_ADMIN',
      }),
    ).toBe(false);
  });

  it('treats CREDITED / payoutBatchId as already credited', () => {
    expect(
      isVehicleChangeParentAlreadyCredited({
        payoutBatchId: null,
        payoutStatus: 'CREDITED',
      }),
    ).toBe(true);
    expect(
      isVehicleChangeParentAlreadyCredited({
        payoutBatchId: 'batch-1',
        payoutStatus: 'NONE',
      }),
    ).toBe(true);
  });

  it('holds parent when Leg 1 is PENDING_REVIEW even if Leg 2 is clean', () => {
    expect(
      resolveVehicleChangeParentHold({
        legHoldStatuses: ['PENDING_REVIEW', 'NONE'],
        closingLegHold: 'NONE',
      }),
    ).toBe('PENDING_REVIEW');
  });

  it('does not credit wallet while parent hold is PENDING_REVIEW', () => {
    expect(shouldCreditVehicleChangeParentWallet('PENDING_REVIEW')).toBe(false);
    expect(shouldCreditVehicleChangeParentWallet('NONE')).toBe(true);
  });
});
