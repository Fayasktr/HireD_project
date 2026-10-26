/*
  Warnings:

  - You are about to drop the column `vehicle_model` on the `drivers` table. All the data in the column will be lost.
  - You are about to drop the column `vehicle_number` on the `drivers` table. All the data in the column will be lost.
  - You are about to drop the column `vehicle_type` on the `drivers` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "drivers" DROP COLUMN "vehicle_model",
DROP COLUMN "vehicle_number",
DROP COLUMN "vehicle_type";
