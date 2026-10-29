import dotenv from 'dotenv';
import {
  PrismaClient,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  UserStatus,
} from '@prisma/client';

// load env
dotenv.config();

const prisma = new PrismaClient();

// get driver code
const targetDriverCode = process.argv[2] || 'DRV-ED2B42A0';

const kycSlots = [
  { type: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE, filename: 'pcc.pdf' },
  { type: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE, filename: 'pan.jpg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT, filename: 'aadhaar_front.jpg' },
  { type: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK, filename: 'aadhaar_back.jpg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT, filename: 'dl_front.jpg' },
  { type: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK, filename: 'dl_back.jpg' },
];

async function main() {
  console.log(`Checking driver: ${targetDriverCode}`);

  // find driver
  const driver = await prisma.driver.findUnique({
    where: { driverCode: targetDriverCode },
    include: {
      user: true,
      documents: true,
    },
  });

  if (!driver) {
    console.error(`Driver with code ${targetDriverCode} not found in database.`);
    process.exit(1);
  }

  console.log(`Found driver ${driver.driverCode} (ID: ${driver.id}, Status: ${driver.status})`);
  console.log(`Existing documents count: ${driver.documents.length}`);

  const now = new Date();

  // update documents
  for (const slot of kycSlots) {
    const existing = driver.documents.find(
      (d) => d.documentType === slot.type && d.side === slot.side
    );

    if (existing) {
      await prisma.driverDocument.update({
        where: { id: existing.id },
        data: {
          status: DriverDocumentStatus.APPROVED,
          reviewedAt: now,
          rejectionReason: null,
          objectKey: existing.objectKey || `drivers/${driver.id}/${slot.type}_${slot.side}.pdf`,
        },
      });
      console.log(`- Approved existing document: ${slot.type} (${slot.side})`);
    } else {
      await prisma.driverDocument.create({
        data: {
          driverId: driver.id,
          documentType: slot.type,
          side: slot.side,
          objectKey: `drivers/${driver.id}/${slot.type}_${slot.side}.pdf`,
          originalFileName: slot.filename,
          contentType: slot.filename.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
          sizeBytes: 102400,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: now,
          reviewedAt: now,
        },
      });
      console.log(`- Created and approved document: ${slot.type} (${slot.side})`);
    }
  }

  // approve other existing documents
  for (const doc of driver.documents) {
    const isKyc = kycSlots.some(
      (slot) => slot.type === doc.documentType && slot.side === doc.side
    );
    if (!isKyc && doc.status !== DriverDocumentStatus.APPROVED) {
      await prisma.driverDocument.update({
        where: { id: doc.id },
        data: {
          status: DriverDocumentStatus.APPROVED,
          reviewedAt: now,
          rejectionReason: null,
        },
      });
      console.log(`- Approved additional document: ${doc.documentType} (${doc.side})`);
    }
  }

  // update driver status
  if (
    driver.status === DriverStatus.PENDING_ONBOARDING ||
    driver.status === DriverStatus.PENDING_REVIEW
  ) {
    await prisma.driver.update({
      where: { id: driver.id },
      data: { status: DriverStatus.ACTIVE },
    });
    console.log(`Updated driver status from ${driver.status} to ${DriverStatus.ACTIVE}`);
  } else {
    console.log(`Driver status remains: ${driver.status}`);
  }

  // update user status
  if (driver.user && driver.user.status === UserStatus.PENDING_VERIFICATION) {
    await prisma.user.update({
      where: { id: driver.userId },
      data: { status: UserStatus.ACTIVE },
    });
    console.log(`Updated user status to ${UserStatus.ACTIVE}`);
  }

  console.log(`All documents for ${targetDriverCode} verified successfully.`);
}

main()
  .catch((err) => {
    console.error('Error verifying documents:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
