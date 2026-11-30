-- CreateTable
CREATE TABLE "work_type_templates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "checklist_items" JSONB NOT NULL DEFAULT '[]',
    "otp_required" BOOLEAN NOT NULL DEFAULT false,
    "yard_rule_required" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "work_type_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "work_type_templates_name_key" ON "work_type_templates"("name");

-- CreateIndex
CREATE INDEX "work_type_templates_is_active_name_idx" ON "work_type_templates"("is_active", "name");
