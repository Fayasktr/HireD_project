-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "ClientPricingMode" AS ENUM ('EXCESS_KM', 'PROGRESSIVE', 'TOTAL_KM');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "client_price_charts" ADD COLUMN IF NOT EXISTS "pricing_mode" "ClientPricingMode" NOT NULL DEFAULT 'EXCESS_KM';
