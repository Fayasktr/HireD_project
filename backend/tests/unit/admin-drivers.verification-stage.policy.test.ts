import { describe, expect, it } from 'vitest';
import { DriverVerificationStage } from '@prisma/client';
import { resolveVerificationStage } from '../../src/modules/admin-drivers/policies/admin-drivers.verification-stage.policy.js';

describe('resolveVerificationStage policy', () => {
  it('moves SUBMITTED to UNDER_REVIEW on first partial approval', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.SUBMITTED,
        isFullyCompliant: false,
        hasRejection: false,
        activated: false,
      })
    ).toBe(DriverVerificationStage.UNDER_REVIEW);
  });

  it('moves to DOCUMENTS_VERIFIED when all required slots are approved without activation', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.UNDER_REVIEW,
        isFullyCompliant: true,
        hasRejection: false,
        activated: false,
      })
    ).toBe(DriverVerificationStage.DOCUMENTS_VERIFIED);
  });

  it('moves to ACTIVE when activated', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.SUBMITTED,
        isFullyCompliant: true,
        hasRejection: false,
        activated: true,
      })
    ).toBe(DriverVerificationStage.ACTIVE);
  });

  it('downgrades DOCUMENTS_VERIFIED back to UNDER_REVIEW on rejection', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.DOCUMENTS_VERIFIED,
        isFullyCompliant: false,
        hasRejection: true,
        activated: false,
      })
    ).toBe(DriverVerificationStage.UNDER_REVIEW);
  });

  it('never downgrades an ACTIVE driver even on document rejection', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.ACTIVE,
        isFullyCompliant: false,
        hasRejection: true,
        activated: false,
      })
    ).toBe(DriverVerificationStage.ACTIVE);
  });

  it('preserves APPROVED when not activated and no rejection occurs', () => {
    expect(
      resolveVerificationStage({
        current: DriverVerificationStage.APPROVED,
        isFullyCompliant: false,
        hasRejection: false,
        activated: false,
      })
    ).toBe(DriverVerificationStage.APPROVED);
  });
});
