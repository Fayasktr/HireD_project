-- Consolidate legacy operational administrator roles into one ADMIN role.
-- Driver and company account roles remain distinct because they serve separate APIs.
ALTER TABLE "admins" ALTER COLUMN "role" DROP DEFAULT;

CREATE TYPE "Role_new" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'COMPANY_ADMIN', 'DRIVER');

ALTER TABLE "admins"
  ALTER COLUMN "role" TYPE "Role_new"
  USING (
    CASE
      WHEN "role"::text IN ('DISPATCHER', 'FINANCE_ADMIN') THEN 'ADMIN'
      ELSE "role"::text
    END
  )::"Role_new";

DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";
ALTER TABLE "admins" ALTER COLUMN "role" SET DEFAULT 'DRIVER'::"Role";
