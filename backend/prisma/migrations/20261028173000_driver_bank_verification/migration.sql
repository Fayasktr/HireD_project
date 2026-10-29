-- Driver bank verification is independent of DriverStatus / KYC document approval.
-- Existing rows default to PENDING_REVIEW (not APPROVED) so ops must explicitly trust payout details.

CREATE TYPE "DriverBankVerificationStatus" AS ENUM (
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED'
);

ALTER TABLE "driver_bank_accounts"
  ADD COLUMN "verification_status" "DriverBankVerificationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  ADD COLUMN "rejected_fields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "rejection_reason" VARCHAR(1000),
  ADD COLUMN "field_rejection_reasons" JSONB,
  ADD COLUMN "reviewed_at" TIMESTAMPTZ(6);

CREATE INDEX "driver_bank_accounts_verification_status_idx"
  ON "driver_bank_accounts"("verification_status");
