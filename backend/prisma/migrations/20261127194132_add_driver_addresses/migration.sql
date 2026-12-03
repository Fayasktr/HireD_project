-- AlterTable
ALTER TABLE "leave_requests" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "driver_addresses" (
    "driver_id" UUID NOT NULL,
    "same_as_permanent" BOOLEAN NOT NULL DEFAULT false,
    "perm_house_name" VARCHAR(100) NOT NULL,
    "perm_address_line" VARCHAR(200) NOT NULL,
    "perm_district" VARCHAR(100) NOT NULL,
    "perm_state" VARCHAR(100) NOT NULL,
    "perm_pin_code" VARCHAR(6) NOT NULL,
    "curr_house_name" VARCHAR(100) NOT NULL,
    "curr_address_line" VARCHAR(200) NOT NULL,
    "curr_district" VARCHAR(100) NOT NULL,
    "curr_state" VARCHAR(100) NOT NULL,
    "curr_pin_code" VARCHAR(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_addresses_pkey" PRIMARY KEY ("driver_id")
);

-- AddForeignKey
ALTER TABLE "driver_addresses" ADD CONSTRAINT "driver_addresses_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
