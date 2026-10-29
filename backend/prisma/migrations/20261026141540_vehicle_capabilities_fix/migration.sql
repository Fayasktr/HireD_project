-- AlterTable
ALTER TABLE "admin_status_audits" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admins" RENAME CONSTRAINT "users_pkey" TO "admins_pkey";

-- AlterTable
ALTER TABLE "trip_expenses" ALTER COLUMN "updated_at" DROP DEFAULT;

-- RenameIndex
ALTER INDEX "users_email_idx" RENAME TO "admins_email_idx";

-- RenameIndex
ALTER INDEX "users_email_key" RENAME TO "admins_email_key";

-- RenameIndex
ALTER INDEX "users_phone_key" RENAME TO "admins_phone_key";

-- RenameIndex
ALTER INDEX "users_role_idx" RENAME TO "admins_role_idx";

-- RenameIndex
ALTER INDEX "users_status_idx" RENAME TO "admins_status_idx";
