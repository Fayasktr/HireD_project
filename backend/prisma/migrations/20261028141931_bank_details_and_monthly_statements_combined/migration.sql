-- DropForeignKey
ALTER TABLE "statements" DROP CONSTRAINT "statements_first_approver_admin_id_fkey";

-- AlterTable
ALTER TABLE "admin_password_reset_tokens" ALTER COLUMN "id" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_first_approver_admin_id_fkey" FOREIGN KEY ("first_approver_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
