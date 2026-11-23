-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "creator_admin_id" UUID;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_creator_admin_id_fkey" FOREIGN KEY ("creator_admin_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
