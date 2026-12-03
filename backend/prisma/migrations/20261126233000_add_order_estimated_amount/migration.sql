-- AlterTable
ALTER TABLE "order_fares"
ADD COLUMN IF NOT EXISTS "estimated_amount" DECIMAL(12, 2);
