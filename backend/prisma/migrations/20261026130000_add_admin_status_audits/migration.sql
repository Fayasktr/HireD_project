-- Preserve administrator-status history for compliance, including actor and reason.
CREATE TABLE "admin_status_audits" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "admin_id" UUID NOT NULL,
  "changed_by_admin_id" UUID NOT NULL,
  "previous_status" "UserStatus" NOT NULL,
  "new_status" "UserStatus" NOT NULL,
  "deactivation_reason" VARCHAR(1000),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "admin_status_audits_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_status_audits_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "admin_status_audits_changed_by_admin_id_fkey" FOREIGN KEY ("changed_by_admin_id") REFERENCES "admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "admin_status_audits_admin_id_created_at_idx" ON "admin_status_audits"("admin_id", "created_at");
CREATE INDEX "admin_status_audits_changed_by_admin_id_idx" ON "admin_status_audits"("changed_by_admin_id");
