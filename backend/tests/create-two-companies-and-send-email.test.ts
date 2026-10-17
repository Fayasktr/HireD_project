import { describe, it, expect, beforeAll } from 'vitest';
import { prisma, prismaService } from '../src/shared/database/prisma.js';
import { emailUtil } from '../src/shared/utils/email.util.js';
import { PrismaCompaniesRepository, CompaniesService } from '../src/modules/admin-company-management/index.js';

describe('Demo Test: Create Two Companies and Dispatch Live Brevo Emails', () => {
  let service: CompaniesService;
  let repository: PrismaCompaniesRepository;

  beforeAll(async () => {
    const isAlive = await prismaService.healthCheck();
    expect(isAlive).toBe(true);

    repository = new PrismaCompaniesRepository(prisma);
    service = new CompaniesService(repository, emailUtil);

    // Clean up if these test emails already exist so tests are idempotent
    await prisma.company.deleteMany({
      where: {
        contactEmail: {
          in: ['venkiteshns2001@gmail.com', 'fayaskpktr@gmail.com'],
        },
      },
    });
  });

  it('Test 1: Creates Company for venkiteshns2001@gmail.com and sends Brevo welcome email', async () => {
    const payload = {
      companyName: 'Venkitesh Fleet Logistics',
      contactPerson: 'Venkitesh N S',
      contactEmail: 'venkiteshns2001@gmail.com',
      contactPhone: '+919847012345',
      address: 'Panampilly Nagar, Kochi, Kerala 682036',
      notes: 'B2B Corporate Partner - Venkitesh Fleet',
      driverSplitPercent: 70,
      companySplitPercent: 30,
    };

    console.log('\n======================================================');
    console.log('--- TEST 1: Creating Company for venkiteshns2001@gmail.com ---');
    console.log('Payload:', JSON.stringify(payload, null, 2));

    const result = await service.createCompany(payload);

    console.log('Result:');
    console.log('  Company ID:', result.company.id);
    console.log('  Company Name:', result.company.companyName);
    console.log('  Contact Email:', result.company.contactEmail);
    console.log('  Is Active (Invariant):', result.company.isActive);
    console.log('  Generated Temp Password:', result.generatedPassword);
    console.log('  Email Dispatched:', result.emailDispatched ? 'SUCCESS' : 'FAILED');

    // Assertions
    expect(result.company.id).toBeDefined();
    expect(result.company.contactEmail).toBe('venkiteshns2001@gmail.com');
    expect(result.company.isActive).toBe(false);
    expect(result.emailDispatched).toBe(true);

    // Verify row in PostgreSQL
    const dbRecord = await prisma.company.findUnique({
      where: { id: result.company.id },
    });
    expect(dbRecord).not.toBeNull();
    expect(dbRecord?.contactEmail).toBe('venkiteshns2001@gmail.com');
    console.log('  Database Persistence: Verified in PostgreSQL (ID: ' + dbRecord?.id + ')');
    console.log('======================================================\n');
  }, 30000);

  it('Test 2: Creates Company for fayaskpktr@gmail.com and sends Brevo welcome email', async () => {
    const payload = {
      companyName: 'Fayas Express Cargo',
      contactPerson: 'Fayas K P',
      contactEmail: 'fayaskpktr@gmail.com',
      contactPhone: '+919847112233',
      address: 'Infopark Phase 2, Kakkanad, Kochi, Kerala 682042',
      notes: 'B2B Corporate Partner - Fayas Express',
      driverSplitPercent: 75,
      companySplitPercent: 25,
    };

    console.log('\n======================================================');
    console.log('--- TEST 2: Creating Company for fayaskpktr@gmail.com ---');
    console.log('Payload:', JSON.stringify(payload, null, 2));

    const result = await service.createCompany(payload);

    console.log('Result:');
    console.log('  Company ID:', result.company.id);
    console.log('  Company Name:', result.company.companyName);
    console.log('  Contact Email:', result.company.contactEmail);
    console.log('  Is Active (Invariant):', result.company.isActive);
    console.log('  Generated Temp Password:', result.generatedPassword);
    console.log('  Email Dispatched:', result.emailDispatched ? 'SUCCESS' : 'FAILED');

    // Assertions
    expect(result.company.id).toBeDefined();
    expect(result.company.contactEmail).toBe('fayaskpktr@gmail.com');
    expect(result.company.isActive).toBe(false);
    expect(result.emailDispatched).toBe(true);

    // Verify row in PostgreSQL
    const dbRecord = await prisma.company.findUnique({
      where: { id: result.company.id },
    });
    expect(dbRecord).not.toBeNull();
    expect(dbRecord?.contactEmail).toBe('fayaskpktr@gmail.com');
    console.log('  Database Persistence: Verified in PostgreSQL (ID: ' + dbRecord?.id + ')');
    console.log('======================================================\n');
  }, 30000);
});
