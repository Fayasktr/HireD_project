ALTER TABLE "statements" ADD COLUMN "invoice_total" DECIMAL(12, 2);

UPDATE "statements"
SET "invoice_total" = "total_trip_amount" + "total_expenses"
WHERE "status" IN ('DRAFT', 'PENDING_VERIFICATION', 'VERIFIED');

ALTER TABLE "b2c_trip_details" ADD COLUMN "invoice_snapshot" JSONB;
