import { describe, it, expect } from 'vitest';
import { prismaService, prisma } from '../src/shared/database/prisma.js';
import { emailUtil } from '../src/shared/utils/email.util.js';
import { PrismaCompaniesRepository, CompaniesService } from '../src/modules/admin-company-management/index.js';

describe('Live Verification: DB Connection, Company Creation & Email Dispatch', () => {
  it('verifies DB health, creates a company, persists to PostgreSQL, and calls Brevo email', async () => {
    // 1. Check Database Health
    const isAlive = await prismaService.healthCheck();
    console.log('\n[1] Database Health Check (SELECT 1):', isAlive ? 'CONNECTED / ALIVE' : 'DOWN');
    expect(isAlive).toBe(true);

    const initialCount = await prisma.company.count();
    console.log('[1] Current Total Companies in Database:', initialCount);

    // 2. Initialize Service and Repository
    const repository = new PrismaCompaniesRepository(prisma);
    const service = new CompaniesService(repository, emailUtil);

    const timestamp = Date.now();
    const testPayload = {
      companyName: `Demo Freight Solutions ${timestamp}`,
      contactPerson: 'Fayas Test Spoc',
      contactEmail: `demo.company.${timestamp}@hiredlogistics.com`,
      contactPhone: '+919847112233',
      address: 'Infopark Phase 2, Kakkanad, Kochi, Kerala 682042',
      notes: 'Live demo test created by verification script',
      driverSplitPercent: 70,
      companySplitPercent: 30,
    };

    console.log('\n[2] Attempting to create company with payload:', JSON.stringify(testPayload, null, 2));

    // 3. Create Company
    const result = await service.createCompany(testPayload);

    console.log('\n[3] Company Created:');
    console.log('    Company ID:', result.company.id);
    console.log('    Company Name:', result.company.companyName);
    console.log('    Contact Email:', result.company.contactEmail);
    console.log('    Is Active (must be false):', result.company.isActive);
    console.log('    Generated Temp Password:', result.generatedPassword);
    console.log('    Email Dispatched via Brevo:', result.emailDispatched ? 'SUCCESS' : 'FAILED / SEE LOGS');

    expect(result.company.id).toBeDefined();
    expect(result.company.isActive).toBe(false);
    expect(result.generatedPassword).toBeDefined();

    // 4. Verify in DB directly via raw query / Prisma findUnique
    console.log('\n[4] Querying PostgreSQL directly for the newly created company...');
    const recordInDb = await prisma.company.findUnique({
      where: { id: result.company.id },
    });

    expect(recordInDb).not.toBeNull();
    console.log('    Found row in DB:');
    console.log('    - DB ID:', recordInDb?.id);
    console.log('    - DB Name:', recordInDb?.companyName);
    console.log('    - DB Email:', recordInDb?.contactEmail);
    console.log('    - DB Driver Split %:', Number(recordInDb?.driverSplitPercent));
    console.log('    - DB Company Split %:', Number(recordInDb?.companySplitPercent));
    console.log('    - DB Active:', recordInDb?.isActive);
    console.log('    - DB Created At:', recordInDb?.createdAt);

    expect(recordInDb?.id).toBe(result.company.id);
    const finalCount = await prisma.company.count();
    console.log('    New Total Companies in Database:', finalCount);
    expect(finalCount).toBeGreaterThanOrEqual(initialCount + 1);

    // 5. Test Brevo email service directly to capture exact response / error
    console.log('\n[5] Directly testing Brevo email dispatch with credentials...');
    const emailResult = await emailUtil.sendCompanyWelcomeEmail({
      toEmail: testPayload.contactEmail,
      toName: testPayload.contactPerson,
      companyName: testPayload.companyName,
      password: result.generatedPassword,
      driverSplitPercent: 70,
      companySplitPercent: 30,
    });
    console.log('    Brevo Dispatch Result:', JSON.stringify(emailResult, null, 2));
  }, 20000);
});
