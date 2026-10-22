import dotenv from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const companyEmail = 'venkiteshns2001@gmail.com';

const vehicles = [
  { makeAndModel: 'Toyota Innova Crysta / Fortuner', registrationNumber: 'KL-32-AB-1234', transmission: 'AUTOMATIC', fuelType: 'DIESEL', vehicleType: 'SUV', isAvailable: true },
  { makeAndModel: 'Honda City ZX', registrationNumber: 'KA-01-MN-5678', transmission: 'MANUAL', fuelType: 'PETROL', vehicleType: 'SEDAN', isAvailable: true },
  { makeAndModel: 'Tata Nexon EV', registrationNumber: 'KL-07-EV-2026', transmission: 'AUTOMATIC', fuelType: 'ELECTRIC', vehicleType: 'SUV', isAvailable: false },
  { makeAndModel: 'Maruti Ertiga Tour', registrationNumber: 'TN-38-CD-4321', transmission: 'MANUAL', fuelType: 'CNG', vehicleType: 'VAN', isAvailable: true },
  { makeAndModel: 'Mercedes-Benz E-Class', registrationNumber: 'KA-03-LX-9999', transmission: 'AUTOMATIC', fuelType: 'DIESEL', vehicleType: 'LUXURY', isAvailable: false },
] as const;

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Company vehicle seed requires NODE_ENV=development.');
  }

  const companies = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT "id" FROM "companies" WHERE "contact_email" = ${companyEmail} LIMIT 1
  `);
  const company = companies[0];
  if (!company) {
    throw new Error(`Company ${companyEmail} was not found. Run npm run prisma:seed first.`);
  }

  for (const vehicle of vehicles) {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "company_vehicles" (
        "company_id", "make_and_model", "registration_number", "transmission", "fuel_type", "vehicle_type", "is_available", "updated_at"
      ) VALUES (
        ${company.id}::uuid,
        ${vehicle.makeAndModel},
        ${vehicle.registrationNumber},
        ${vehicle.transmission}::"VehicleTransmission",
        ${vehicle.fuelType}::"VehicleFuelType",
        ${vehicle.vehicleType}::"VehicleCategory",
        ${vehicle.isAvailable},
        CURRENT_TIMESTAMP
      ) ON CONFLICT ("registration_number") DO NOTHING
    `);
  }

  console.log(`Seeded company vehicles for ${companyEmail}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
