import crypto from 'node:crypto';
import dotenv from 'dotenv';
import argon2 from 'argon2';
import {
  PrismaClient,
  DriverStatus,
  UserStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverVehicleCapability,
  DriverFuelCapability,
  DriverGearCapability,
} from '@prisma/client';

// load env
dotenv.config();

const prisma = new PrismaClient();

const kycDocs = [
  { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE, filename: 'police_clearance.pdf', contentType: 'application/pdf' },
  { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE, filename: 'pan_card.jpg', contentType: 'image/jpeg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT, filename: 'aadhaar_front.jpg', contentType: 'image/jpeg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK, filename: 'aadhaar_back.jpg', contentType: 'image/jpeg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT, filename: 'license_front.jpg', contentType: 'image/jpeg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK, filename: 'license_back.jpg', contentType: 'image/jpeg' },
  { type: DriverDocumentType.PASSBOOK, side: DriverDocumentSide.SINGLE, filename: 'bank_passbook.jpg', contentType: 'image/jpeg' },
];

async function main() {
  console.log('Creating new verified driver in database...');

  // hash password
  const password = process.env.SEED_DRIVER_PASSWORD;
  if (!password) throw new Error('SEED_DRIVER_PASSWORD is required');
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const driverCode = `DRV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const now = new Date();

  // create user and driver
  const user = await prisma.user.create({
    data: {
      email: `driver.${driverCode.toLowerCase()}@hired.in`,
      phone: `+919846${Math.floor(100000 + Math.random() * 900000)}`,
      fullName: 'Rahul Menon',
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: now,
      driver: {
        create: {
          driverCode,
          district: 'Ernakulam',
          pincode: '682020',
          locality: 'Kadavanthra',
          vehicleTypes: [
            DriverVehicleCapability.CAR,
            DriverVehicleCapability.PICKUP,
            DriverVehicleCapability.VAN,
          ],
          fuelTypes: [
            DriverFuelCapability.FUEL,
            DriverFuelCapability.ELECTRIC,
          ],
          gearTypes: [
            DriverGearCapability.MANUAL,
            DriverGearCapability.AUTOMATIC,
          ],
          status: DriverStatus.ACTIVE,
          isOnline: false,
          profileImageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face',
        },
      },
    },
    include: {
      driver: true,
    },
  });

  const driver = user.driver;
  if (!driver) {
    throw new Error('Failed to create driver profile.');
  }

  // create bank account
  await prisma.driverBankAccount.create({
    data: {
      driverId: driver.id,
      accountHolderName: user.fullName || 'Rahul Menon',
      accountNumber: '91984601234502',
      ifscCode: 'SBIN0070142',
      bankName: 'State Bank of India',
    },
  });

  // create approved documents
  for (const doc of kycDocs) {
    await prisma.driverDocument.create({
      data: {
        driverId: driver.id,
        documentType: doc.type,
        side: doc.side,
        objectKey: `drivers/${driver.id}/${doc.type}_${doc.side}.pdf`,
        originalFileName: doc.filename,
        contentType: doc.contentType,
        sizeBytes: 154000,
        status: DriverDocumentStatus.APPROVED,
        submittedAt: now,
        reviewedAt: now,
        rejectionReason: null,
      },
    });
  }

  console.log(`Driver created successfully: ${driver.driverCode}`);
  console.log({
    id: driver.id,
    driverCode: driver.driverCode,
    name: user.fullName,
    email: user.email,
    phone: user.phone,
    status: driver.status,
    documentsCount: kycDocs.length,
  });
}

main()
  .catch((err) => {
    console.error('Error creating driver:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
