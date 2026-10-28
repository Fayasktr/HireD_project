import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const prisma = new PrismaClient();
const companyEmail = 'venkiteshns2001@gmail.com';

const vehicles = [
  { makeAndModel: 'Toyota Innova Crysta / Fortuner', registrationNumber: 'KL-32-AB-1234', transmission: 'AUTOMATIC', fuelType: 'DIESEL', vehicleType: 'CAR', isAvailable: true },
  { makeAndModel: 'Honda City ZX', registrationNumber: 'KA-01-MN-5678', transmission: 'MANUAL', fuelType: 'PETROL', vehicleType: 'CAR', isAvailable: true },
  { makeAndModel: 'Tata Nexon EV', registrationNumber: 'KL-07-EV-2026', transmission: 'AUTOMATIC', fuelType: 'ELECTRIC', vehicleType: 'CAR', isAvailable: false },
  { makeAndModel: 'Maruti Ertiga Tour', registrationNumber: 'TN-38-CD-4321', transmission: 'MANUAL', fuelType: 'CNG', vehicleType: 'VAN', isAvailable: true },
  { makeAndModel: 'Mercedes-Benz E-Class', registrationNumber: 'KA-03-LX-9999', transmission: 'AUTOMATIC', fuelType: 'DIESEL', vehicleType: 'CAR', isAvailable: false },
] as const;

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Company vehicle seed requires NODE_ENV=development.');
  }

  const user = await prisma.user.findUnique({
    where: { email: companyEmail },
    include: { company: { select: { id: true } } },
  });
  const company = user?.company;
  if (!company) {
    throw new Error(`Company ${companyEmail} was not found. Run npm run prisma:seed first.`);
  }

  for (const vehicle of vehicles) {
    await prisma.companyVehicle.upsert({
      where: { registrationNumber: vehicle.registrationNumber },
      update: {},
      create: { companyId: company.id, ...vehicle },
    });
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
