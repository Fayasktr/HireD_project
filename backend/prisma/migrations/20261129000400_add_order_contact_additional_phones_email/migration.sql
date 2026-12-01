-- AlterTable
ALTER TABLE "order_contacts"
ADD COLUMN "additional_phones" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "contact_email" VARCHAR(255);
