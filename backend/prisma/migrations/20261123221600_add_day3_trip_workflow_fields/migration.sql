-- AlterTable
ALTER TABLE "trips"
ADD COLUMN "backdated_rejected_by_id" UUID,
ADD COLUMN "backdated_justification" VARCHAR(1000),
ADD COLUMN "backdated_rejection_reason" VARCHAR(1000),
ADD COLUMN "backdated_evidence_photos" JSONB,
ADD COLUMN "edit_audit_log" JSONB;

-- AlterTable
ALTER TABLE "b2c_packages"
ADD COLUMN "included_waiting_minutes" INTEGER,
ADD COLUMN "excess_waiting_rate_per_min" DECIMAL(10, 2);

-- AlterTable
ALTER TABLE "b2c_trip_details"
ADD COLUMN "customer_email" VARCHAR(255),
ADD COLUMN "extra_contact_phone" VARCHAR(30);

-- AddForeignKey
ALTER TABLE "trips"
ADD CONSTRAINT "trips_backdated_rejected_by_id_fkey"
FOREIGN KEY ("backdated_rejected_by_id") REFERENCES "admins"("user_id")
ON DELETE SET NULL ON UPDATE CASCADE;
