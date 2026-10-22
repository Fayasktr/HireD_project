ALTER TABLE "company_vehicles" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);

CREATE INDEX "company_vehicles_company_id_deleted_at_idx" ON "company_vehicles"("company_id", "deleted_at");
