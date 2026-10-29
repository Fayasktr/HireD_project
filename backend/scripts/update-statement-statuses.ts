import dotenv from 'dotenv';
import argon2 from 'argon2';
import { PrismaClient, AdminRole, StatementStatus, UserStatus } from '@prisma/client';

// load env
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('Updating statement statuses in database...');

  // get main admin
  const ajmalAdmin = await prisma.admin.findFirst({
    include: { user: true },
  });

  if (!ajmalAdmin) {
    throw new Error('Admin AJMAL not found.');
  }

  // get or create second admin
  let financeUser = await prisma.user.findUnique({
    where: { email: 'finance.admin@hired.com' },
  });

  if (!financeUser) {
    const password = process.env.SEED_FINANCE_ADMIN_PASSWORD;
    if (!password) throw new Error('SEED_FINANCE_ADMIN_PASSWORD is required');
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    financeUser = await prisma.user.create({
      data: {
        email: 'finance.admin@hired.com',
        fullName: 'Finance Creator Admin',
        phone: '+919876599999',
        passwordHash,
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.admin.create({
      data: {
        userId: financeUser.id,
        role: AdminRole.ADMIN,
      },
    });
    console.log('Created second admin: finance.admin@hired.com');
  }

  // update VK Logistics statement to PENDING_VERIFICATION (one admin verified)
  const vkCompany = await prisma.company.findFirst({
    where: { companyName: 'VK Logistics' },
  });

  if (vkCompany) {
    const updatedVk = await prisma.statement.updateMany({
      where: { companyId: vkCompany.id, month: '2026-09' },
      data: {
        status: StatementStatus.PENDING_VERIFICATION,
        creatorAdminId: financeUser.id,
        firstApproverAdminId: financeUser.id,
        firstVerifiedAt: new Date('2026-10-01T10:00:00.000Z'),
        verifierAdminId: null,
        secondVerifiedAt: null,
        publishedAt: null,
      },
    });
    console.log(`Updated VK Logistics statement to PENDING_VERIFICATION (${updatedVk.count} record)`);
  }

  // update BOMMA statement to DRAFT
  const bommaCompany = await prisma.company.findFirst({
    where: { companyName: 'BOMMA' },
  });

  if (bommaCompany) {
    const updatedBomma = await prisma.statement.updateMany({
      where: { companyId: bommaCompany.id, month: '2026-09' },
      data: {
        status: StatementStatus.DRAFT,
        creatorAdminId: ajmalAdmin.userId,
        firstApproverAdminId: null,
        firstVerifiedAt: null,
        verifierAdminId: null,
        secondVerifiedAt: null,
        publishedAt: null,
      },
    });
    console.log(`Updated BOMMA statement to DRAFT (${updatedBomma.count} record)`);
  }

  // update Bharath Britto Company statement to PENDING_VERIFICATION
  const bbCompany = await prisma.company.findFirst({
    where: { companyName: 'Bharath Britto Company' },
  });

  if (bbCompany) {
    const updatedBb = await prisma.statement.updateMany({
      where: { companyId: bbCompany.id, month: '2026-09' },
      data: {
        status: StatementStatus.PENDING_VERIFICATION,
        creatorAdminId: financeUser.id,
        firstApproverAdminId: financeUser.id,
        firstVerifiedAt: new Date('2026-10-01T11:00:00.000Z'),
        verifierAdminId: null,
        secondVerifiedAt: null,
        publishedAt: null,
      },
    });
    console.log(`Updated Bharath Britto statement to PENDING_VERIFICATION (${updatedBb.count} record)`);
  }

  console.log('All statement statuses updated successfully.');
}

main()
  .catch((err) => {
    console.error('Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
