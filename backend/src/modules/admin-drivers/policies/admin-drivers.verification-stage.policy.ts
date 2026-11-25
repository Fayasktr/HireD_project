import { DriverVerificationStage } from '@prisma/client';

export interface ResolveVerificationStageInput {
  current: DriverVerificationStage;
  isFullyCompliant: boolean;
  hasRejection: boolean;
  activated: boolean;
}

// next verification stage after document review
export function resolveVerificationStage(
  input: ResolveVerificationStageInput
): DriverVerificationStage {
  if (input.current === DriverVerificationStage.ACTIVE || input.activated) {
    return DriverVerificationStage.ACTIVE;
  }

  if (input.hasRejection) {
    return DriverVerificationStage.UNDER_REVIEW;
  }

  if (input.isFullyCompliant) {
    return DriverVerificationStage.DOCUMENTS_VERIFIED;
  }

  if (input.current === DriverVerificationStage.SUBMITTED) {
    return DriverVerificationStage.UNDER_REVIEW;
  }

  return input.current;
}
