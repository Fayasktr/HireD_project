-- AlterTable
ALTER TABLE "orders"
ADD COLUMN IF NOT EXISTS "work_type" VARCHAR(100),
ADD COLUMN IF NOT EXISTS "yard_rule_required" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "order_vehicle_requirements"
ADD COLUMN IF NOT EXISTS "secondary_vehicle_id" UUID;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "order_vehicle_requirements_secondary_vehicle_id_idx"
ON "order_vehicle_requirements"("secondary_vehicle_id");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'order_vehicle_requirements_secondary_vehicle_id_fkey'
  ) THEN
    ALTER TABLE "order_vehicle_requirements"
    ADD CONSTRAINT "order_vehicle_requirements_secondary_vehicle_id_fkey"
    FOREIGN KEY ("secondary_vehicle_id") REFERENCES "company_vehicles"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
