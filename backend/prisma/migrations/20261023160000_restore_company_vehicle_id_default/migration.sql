-- The statements migration removed this default unintentionally. Restore it so
-- direct SQL inserts and Prisma-backed inserts both receive a UUID.
ALTER TABLE "company_vehicles"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
