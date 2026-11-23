-- CreateEnum
CREATE TYPE "SalaryAccrualStatus" AS ENUM ('ACCRUED', 'PAID', 'ON_HOLD');

-- CreateTable
CREATE TABLE "driver_salary_accruals" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "SalaryAccrualStatus" NOT NULL DEFAULT 'ACCRUED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_salary_accruals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "driver_salary_accruals_driver_id_month_key" ON "driver_salary_accruals"("driver_id", "month");

-- AddForeignKey
ALTER TABLE "driver_salary_accruals" ADD CONSTRAINT "driver_salary_accruals_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

