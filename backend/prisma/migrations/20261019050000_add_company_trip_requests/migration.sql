-- AlterTable
ALTER TABLE "orders"
  ADD COLUMN "company_id" UUID,
  ADD COLUMN "trip_type" VARCHAR(50) NOT NULL DEFAULT 'POINT_TO_POINT',
  ADD COLUMN "automatic" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "is_electric" BOOLEAN NOT NULL DEFAULT false,
  ALTER COLUMN "status" SET DEFAULT 'RECEIVED';

-- CreateIndex
CREATE INDEX "orders_company_id_idx" ON "orders"("company_id");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
