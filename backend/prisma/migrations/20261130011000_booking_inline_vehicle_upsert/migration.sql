-- Replace global registration_number uniqueness with company-scoped active partial unique index
DROP INDEX IF EXISTS "company_vehicles_registration_number_key";

CREATE UNIQUE INDEX IF NOT EXISTS "company_vehicles_company_reg_active_key"
  ON "company_vehicles"("company_id", "registration_number")
  WHERE "deleted_at" IS NULL;

-- Store unsubmitted inline draft vehicle inputs without inserting premature fleet rows
ALTER TABLE "order_vehicle_requirements"
  ADD COLUMN IF NOT EXISTS "draft_vehicle_data" JSONB;
