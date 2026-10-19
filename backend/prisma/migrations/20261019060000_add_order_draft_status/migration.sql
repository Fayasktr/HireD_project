-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'DRAFT' BEFORE 'RECEIVED';

-- AlterTable
ALTER TABLE "orders"
  ALTER COLUMN "pickup_address" DROP NOT NULL,
  ALTER COLUMN "drop_address" DROP NOT NULL,
  ALTER COLUMN "scheduled_at" DROP NOT NULL;
