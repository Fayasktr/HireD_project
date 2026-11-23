-- AlterTable
ALTER TABLE "trip_executions" ALTER COLUMN "discrepancy_percent" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "trip_odometer_verifications" ALTER COLUMN "discrepancy_percent" SET DATA TYPE DECIMAL(10,2);
