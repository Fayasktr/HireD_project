-- DropIndex
DROP INDEX IF EXISTS "client_price_charts_company_id_key";

-- AlterTable
ALTER TABLE "client_price_charts" ADD COLUMN IF NOT EXISTS "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "driver_payout_charts" ADD COLUMN IF NOT EXISTS "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "client_price_charts_company_id_is_active_effective_from_idx" ON "client_price_charts"("company_id", "is_active", "effective_from");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "client_price_charts_is_default_is_active_effective_from_idx" ON "client_price_charts"("is_default", "is_active", "effective_from");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "driver_payout_charts_is_active_effective_from_idx" ON "driver_payout_charts"("is_active", "effective_from");
