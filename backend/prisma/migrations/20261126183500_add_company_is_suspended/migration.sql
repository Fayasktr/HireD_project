ALTER TABLE "companies" ADD COLUMN "is_suspended" BOOLEAN NOT NULL DEFAULT false;

UPDATE "companies"
SET "is_suspended" = true
WHERE "is_active" = false AND "must_change_password" = false;

CREATE INDEX "companies_is_suspended_idx" ON "companies"("is_suspended");
