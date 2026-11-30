ALTER TABLE "concerns" ADD COLUMN "sla_escalated_at" TIMESTAMPTZ(6);
ALTER TABLE "trip_odometer_verifications" ADD COLUMN "sla_escalated_at" TIMESTAMPTZ(6);
