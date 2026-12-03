ALTER TABLE "approval_requests"
ADD COLUMN "sla_escalated_at" TIMESTAMPTZ(6);

CREATE INDEX "approval_requests_status_sla_escalated_at_idx"
ON "approval_requests"("status", "sla_escalated_at");
