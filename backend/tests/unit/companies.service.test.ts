/**
 * ==============================================================================
 * Unit Tests: Companies Service & Domain Invariants
 * File: backend/tests/unit/companies.service.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import {
  CompaniesService,
  ICompaniesRepository,
  CompanyEntity,
  CompanyProps,
  CompanyRegionSummary,
  CompanyPriceChartSummary,
  UpdateCompanyDetailsDto,
  CreateCompanyRepoInput,
  CreateCompanyDto,
  FindCompaniesQueryOptions,
  CompanyCreditAdjustmentDto,
  CompanyCreditLedgerEntryDto,
  FindCreditHistoryOptions,
} from '../../src/modules/admin-company-management/index.js';
import { buildCompanyCreditSummary, CompanyCreditSummary } from '../../src/shared/credit/revolving-credit.helper.js';
import { IEmailService, SendCompanyWelcomeEmailInput, SendEmailResult } from '../../src/shared/utils/email.util.js';
import { DuplicateError, NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

class InMemoryCompaniesRepository implements ICompaniesRepository {
  public companies = new Map<string, CompanyEntity>();
  public activeRegions = new Map<string, CompanyRegionSummary>([
    ['11111111-1111-4111-8111-111111111111', { id: '11111111-1111-4111-8111-111111111111', name: 'Kochi', code: 'COK' }],
    ['22222222-2222-4222-8222-222222222222', { id: '22222222-2222-4222-8222-222222222222', name: 'Bengaluru', code: 'BLR' }],
  ]);

  public async findActiveRegionIds(regionIds: string[]): Promise<string[]> {
    return regionIds.filter((id) => this.activeRegions.has(id));
  }
  public ledger: CompanyCreditLedgerEntryDto[] = [];
  public lastCreateInput: CreateCompanyRepoInput | null = null;

  public async applyCreditAdjustment(
    companyId: string,
    dto: CompanyCreditAdjustmentDto,
    actorAdminId?: string
  ): Promise<CompanyCreditSummary> {
    const existing = this.companies.get(companyId);
    if (!existing) throw new NotFoundError('Company', companyId);
    const used = Math.max(0, existing.credit.usedCredit - dto.amount);
    const credit = buildCompanyCreditSummary({
      creditLimit: existing.credit.creditLimit,
      usedCredit: used,
      reservedCredit: existing.credit.reservedCredit,
    });
    this.companies.set(companyId, new CompanyEntity({ ...(existing as any), credit }));
    this.ledger.push({
      id: randomUUID(),
      companyId,
      type: dto.type,
      amount: dto.amount,
      previousLimit: existing.credit.creditLimit,
      newLimit: credit.creditLimit,
      previousUsed: existing.credit.usedCredit,
      newUsed: used,
      previousReserved: existing.credit.reservedCredit,
      newReserved: credit.reservedCredit,
      referenceId: dto.referenceId ?? null,
      reason: dto.reason,
      createdById: actorAdminId ?? null,
      createdAt: new Date(),
    });
    return credit;
  }

  public async findCreditHistory(
    companyId: string,
    options: FindCreditHistoryOptions
  ): Promise<{ items: CompanyCreditLedgerEntryDto[]; total: number }> {
    const rows = this.ledger.filter((r) => r.companyId === companyId && (!options.type || r.type === options.type));
    return { items: rows.slice(options.skip, options.skip + options.take), total: rows.length };
  }

  public async findDetailsById(id: string) {
    const company = await this.findById(id);
    if (!company) return null;
    const profile = company.toJSON();
    return {
      ...profile,
      billingAddress: profile.address,
      contactName: profile.contactPerson,
      contactNumber: profile.contactPhone,
      payoutSplit: { driverPercent: profile.driverSplitPercent, companyPercent: profile.companySplitPercent },
      totalOrders: 0,
      completedOrders: 0,
      rejectedOrders: 0,
      cancelledOrders: 0,
      totalTripAmount: 0,
      averageTripAmount: null,
      vehicles: [],
    };
  }

  public async findById(id: string): Promise<CompanyEntity | null> {
    return this.companies.get(id) ?? null;
  }

  public async findByEmail(email: string): Promise<CompanyEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const c of this.companies.values()) {
      if (c.contactEmail === normalized) return c;
    }
    return null;
  }

  public async findByPhone(phone: string): Promise<CompanyEntity | null> {
    const normalized = phone.trim();
    for (const c of this.companies.values()) {
      if (c.contactPhone === normalized) return c;
    }
    return null;
  }

  public async findByName(companyName: string): Promise<CompanyEntity | null> {
    const normalized = companyName.toLowerCase().trim();
    for (const c of this.companies.values()) {
      if (c.companyName.toLowerCase() === normalized) return c;
    }
    return null;
  }

  public async findAll(): Promise<CompanyEntity[]> {
    return Array.from(this.companies.values());
  }

  public async findAndCountAll(
    options: FindCompaniesQueryOptions
  ): Promise<{ items: CompanyEntity[]; total: number }> {
    let list = Array.from(this.companies.values());
    if (options.status === 'SUSPENDED') {
      list = list.filter((c) => c.isSuspended);
    } else if (options.status === 'ACTIVE') {
      list = list.filter((c) => c.isActive && !c.isSuspended);
    } else if (options.status === 'PENDING') {
      list = list.filter((c) => !c.isActive && !c.isSuspended);
    }
    if (options.isSuspended !== undefined) {
      list = list.filter((c) => c.isSuspended === options.isSuspended);
    }
    if (options.isActive !== undefined) {
      list = list.filter((c) => c.isActive === options.isActive);
    }
    if (options.regionId) {
      list = list.filter((c) => c.regionIds.includes(options.regionId!));
    }
    if (options.search && options.search.trim().length > 0) {
      const q = options.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.companyName.toLowerCase().includes(q) ||
          c.contactPerson.toLowerCase().includes(q) ||
          c.contactEmail.toLowerCase().includes(q) ||
          c.contactPhone.toLowerCase().includes(q)
      );
    }
    const total = list.length;
    const items = list.slice(options.skip, options.skip + options.take);
    return { items, total };
  }

  public async existsByEmail(email: string): Promise<boolean> {
    return (await this.findByEmail(email)) !== null;
  }

  public async create(data: CreateCompanyRepoInput): Promise<CompanyEntity> {
    this.lastCreateInput = data;
    const id = randomUUID();
    const entity = new CompanyEntity({
      id,
      companyName: data.companyName,
      contactPerson: data.contactPerson,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      address: data.address,
      notes: data.notes,
      passwordHash: data.passwordHash,
      driverSplitPercent: data.driverSplitPercent,
      companySplitPercent: data.companySplitPercent,
      isActive: data.isActive,
      isSuspended: data.isSuspended ?? false,
      mustChangePassword: true,
      credit: buildCompanyCreditSummary({ creditLimit: data.creditLimit ?? 0, usedCredit: 0, reservedCredit: 0 }),
      regions: (data.regionIds ?? []).map((rid) => this.activeRegions.get(rid) ?? { id: rid, name: rid, code: 'REG' }),
      priceChart: data.clientPriceChart
        ? {
            id: randomUUID(),
            name: data.clientPriceChart.name.trim(),
            effectiveFrom: data.clientPriceChart.effectiveFrom
              ? new Date(data.clientPriceChart.effectiveFrom)
              : new Date(),
            bands: data.clientPriceChart.bands.map((b) => ({
              id: randomUUID(),
              minDistanceKm: b.minDistanceKm,
              maxDistanceKm: b.maxDistanceKm ?? null,
              ratePerKm: b.ratePerKm,
              baseFare: b.baseFare ?? 0,
            })),
          }
        : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    this.companies.set(id, entity);
    return entity;
  }

  public async update(
    id: string,
    data: Partial<CompanyProps> | Partial<CompanyEntity> | UpdateCompanyDetailsDto
  ): Promise<CompanyEntity> {
    const existing = this.companies.get(id);
    if (!existing) {
      throw new NotFoundError('Company', id);
    }
    const pData = data as Partial<CompanyProps>;
    const updated = new CompanyEntity({
      id: existing.id,
      companyName: pData.companyName ?? existing.companyName,
      contactPerson: pData.contactPerson ?? existing.contactPerson,
      contactEmail: pData.contactEmail ?? existing.contactEmail,
      contactPhone: pData.contactPhone ?? existing.contactPhone,
      address: pData.address ?? existing.address,
      notes: pData.notes !== undefined ? pData.notes : existing.notes,
      passwordHash: existing.passwordHash,
      credit: existing.credit,
      priceChart: existing.priceChart,
      regions: (data as UpdateCompanyDetailsDto).regionIds !== undefined
        ? ((data as UpdateCompanyDetailsDto).regionIds ?? []).map((rid) => this.activeRegions.get(rid) ?? { id: rid, name: rid, code: 'REG' })
        : existing.regions,
      driverSplitPercent: pData.driverSplitPercent ?? existing.driverSplitPercent,
      companySplitPercent: pData.companySplitPercent ?? existing.companySplitPercent,
      isActive: pData.isActive !== undefined ? pData.isActive : existing.isActive,
      isSuspended: pData.isSuspended !== undefined ? pData.isSuspended : existing.isSuspended,
      mustChangePassword: existing.mustChangePassword,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.companies.set(id, updated);
    return updated;
  }

  public async updateStatus(id: string, isActive: boolean, isSuspended?: boolean): Promise<CompanyEntity> {
    const existing = this.companies.get(id);
    if (!existing) {
      throw new NotFoundError('Company', id);
    }
    const updated = existing.withUpdatedStatus(isActive, isSuspended);
    this.companies.set(id, updated);
    return updated;
  }

  public async updateSplits(
    id: string,
    driverSplitPercent: number,
    companySplitPercent: number
  ): Promise<CompanyEntity> {
    const existing = this.companies.get(id);
    if (!existing) {
      throw new NotFoundError('Company', id);
    }
    const updated = existing.withUpdatedSplits(driverSplitPercent, companySplitPercent);
    this.companies.set(id, updated);
    return updated;
  }

  public async exists(id: string): Promise<boolean> {
    return this.companies.has(id);
  }
}

class MockEmailService implements IEmailService {
  public dispatchedEmails: SendCompanyWelcomeEmailInput[] = [];
  public shouldFail = false;
  public shouldThrow = false;

  public async sendEmail(): Promise<SendEmailResult> {
    return { success: true, messageId: 'msg_test_email' };
  }

  public async sendCompanyPasswordResetEmail(): Promise<SendEmailResult> {
    return { success: true, messageId: 'msg_test_reset' };
  }

  public async sendOrderRejectionEmail(): Promise<SendEmailResult> {
    return { success: true, messageId: 'msg_test_reject' };
  }

  public async sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult> {
    this.dispatchedEmails.push(input);
    if (this.shouldThrow) {
      throw new Error('Network timeout reaching Brevo API');
    }
    if (this.shouldFail) {
      return { success: false, error: 'Brevo invalid recipient' };
    }
    return { success: true, messageId: 'msg_test_12345' };
  }
}

describe('CompaniesService Unit Tests', () => {
  let repo: InMemoryCompaniesRepository;
  let emailService: MockEmailService;
  let service: CompaniesService;

  beforeEach(() => {
    repo = new InMemoryCompaniesRepository();
    emailService = new MockEmailService();
    service = new CompaniesService(repo, emailService);
  });

  describe('generateCompanyPassword', () => {
    it('generates a password matching <cleanName>@<4Digits>', () => {
      const pwd = service.generateCompanyPassword('Acme Logistics, LLC!');
      expect(pwd).toMatch(/^AcmeLogisticsLLC@[1-9]\d{3}$/);
    });

    it('handles special characters only by falling back to Company@<4Digits>', () => {
      const pwd = service.generateCompanyPassword('$$$!!!');
      expect(pwd).toMatch(/^Company@[1-9]\d{3}$/);
    });
  });

  describe('createCompany', () => {
    const validDto: CreateCompanyDto = {
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      address: '123 Logistics Way, Kochi, Kerala',
      notes: 'Initial enterprise trial agreement',
      driverSplitPercent: 80,
      companySplitPercent: 20,
    };

    it('creates company in inactive state (isActive: false) and hashes password with Argon2id', async () => {
      const result = await service.createCompany(validDto);

      expect(result.company.id).toBeDefined();
      expect(result.company.companyName).toBe(validDto.companyName);
      expect(result.company.contactEmail).toBe(validDto.contactEmail);
      expect(result.company.isActive).toBe(false);
      expect(result.company.isSuspended).toBe(false);
      expect(result.company.mustChangePassword).toBe(true);
      expect((result.company as any).passwordHash).toBeUndefined(); // toJSON strips hash
      expect(result.emailDispatched).toBe(true);
      expect(result.generatedPassword).toMatch(/^AcmeFleetSolutions@[1-9]\d{3}$/);

      // Verify stored password hash in repo is valid Argon2id
      const stored = await repo.findById(result.company.id);
      expect(stored).not.toBeNull();
      expect(stored!.isActive).toBe(false);
      const isArgonValid = await argon2.verify(stored!.passwordHash, result.generatedPassword!);
      expect(isArgonValid).toBe(true);

      // Verify email was dispatched
      expect(emailService.dispatchedEmails).toHaveLength(1);
      expect(emailService.dispatchedEmails[0].toEmail).toBe(validDto.contactEmail);
      expect(emailService.dispatchedEmails[0].password).toBe(result.generatedPassword);
    });

    it('sends the welcome email only after the company is persisted', async () => {
      const sendWelcomeEmail = vi.spyOn(emailService, 'sendCompanyWelcomeEmail').mockImplementation(async (input) => {
        expect(await repo.findByEmail(input.toEmail)).not.toBeNull();
        return { success: true, messageId: 'msg_test_12345' };
      });

      await service.createCompany(validDto);

      expect(sendWelcomeEmail).toHaveBeenCalledOnce();
    });

    it('returns emailDispatched: false when Brevo email service returns failure without crashing', async () => {
      emailService.shouldFail = true;

      const result = await service.createCompany(validDto);

      expect(result.company.id).toBeDefined();
      expect(result.emailDispatched).toBe(false);
      const stored = await repo.findById(result.company.id);
      expect(stored).not.toBeNull();
    });

    it('returns emailDispatched: false when Brevo email service throws without crashing', async () => {
      emailService.shouldThrow = true;

      const result = await service.createCompany(validDto);

      expect(result.company.id).toBeDefined();
      expect(result.emailDispatched).toBe(false);
      const stored = await repo.findById(result.company.id);
      expect(stored).not.toBeNull();
    });

    it('throws DuplicateError when company with the same contact email already exists', async () => {
      await service.createCompany(validDto);

      await expect(service.createCompany(validDto)).rejects.toThrow(DuplicateError);
    });
  });

  describe('getCompanyById', () => {
    it('retrieves existing company', async () => {
      const created = await service.createCompany({
        companyName: 'Test Corp',
        contactPerson: 'John Smith',
        contactEmail: 'john@testcorp.com',
        contactPhone: '+919988776655',
        address: 'MG Road, Bangalore',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const found = await service.getCompanyById(created.company.id);
      expect(found.id).toBe(created.company.id);
      expect(found.companyName).toBe('Test Corp');
    });

    it('throws NotFoundError for non-existent company ID', async () => {
      await expect(service.getCompanyById(randomUUID())).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateCompanyStatus (US-014)', () => {
    it('activates an inactive company successfully', async () => {
      const created = await service.createCompany({
        companyName: 'Fleet Dynamics',
        contactPerson: 'Alice',
        contactEmail: 'alice@fleet.com',
        contactPhone: '+919876543210',
        address: '123 Harbor Rd, Kochi',
        driverSplitPercent: 80,
        companySplitPercent: 20,
      });

      expect(created.company.isActive).toBe(false);

      const updated = await service.updateCompanyStatus(created.company.id, {
        isActive: true,
        reason: 'KYC verified and approved',
      });

      expect(updated.id).toBe(created.company.id);
      expect(updated.isActive).toBe(true);

      const fetched = await service.getCompanyById(created.company.id);
      expect(fetched.isActive).toBe(true);
    });

    it('deactivates an active company', async () => {
      const created = await service.createCompany({
        companyName: 'Cargo One',
        contactPerson: 'Bob',
        contactEmail: 'bob@cargo.com',
        contactPhone: '+919876543211',
        address: '456 Freight Ave, Kozhikode',
        driverSplitPercent: 80,
        companySplitPercent: 20,
      });

      await service.updateCompanyStatus(created.company.id, { isActive: true });
      const deactivated = await service.updateCompanyStatus(created.company.id, {
        isActive: false,
        reason: 'Payment compliance issue',
      });

      expect(deactivated.isActive).toBe(false);
    });

    it('throws NotFoundError when updating non-existent company status', async () => {
      await expect(
        service.updateCompanyStatus(randomUUID(), { isActive: true })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateCompanyDetails (US-013)', () => {
    it('updates company name, contact person, phone, and address', async () => {
      const created = await service.createCompany({
        companyName: 'Old Fleet Name',
        contactPerson: 'Old Contact',
        contactEmail: 'contact@oldfleet.com',
        contactPhone: '+919876543212',
        address: 'Old Address, Trivandrum',
        driverSplitPercent: 75,
        companySplitPercent: 25,
      });

      const updated = await service.updateCompanyDetails(created.company.id, {
        companyName: 'New Fleet Brand',
        contactPerson: 'New Contact Person',
        contactPhone: '+919999999999',
        address: 'New HQ, Infopark, Kochi',
        notes: 'Upgraded to premium tier',
      });

      expect(updated.companyName).toBe('New Fleet Brand');
      expect(updated.contactPerson).toBe('New Contact Person');
      expect(updated.contactPhone).toBe('+919999999999');
      expect(updated.address).toBe('New HQ, Infopark, Kochi');
      expect(updated.notes).toBe('Upgraded to premium tier');
    });

    it('throws DuplicateError when company name conflicts with another company', async () => {
      await service.createCompany({
        companyName: 'Unique Logistics Co',
        contactPerson: 'Leader',
        contactEmail: 'leader@unique.com',
        contactPhone: '+919876543213',
        address: 'Address 1',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const second = await service.createCompany({
        companyName: 'Second Logistics Co',
        contactPerson: 'Leader 2',
        contactEmail: 'leader2@unique.com',
        contactPhone: '+919876543214',
        address: 'Address 2',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      await expect(
        service.updateCompanyDetails(second.company.id, {
          companyName: 'Unique Logistics Co',
        })
      ).rejects.toThrow(DuplicateError);
    });

    it('allows updating other details without error when company name remains identical', async () => {
      const created = await service.createCompany({
        companyName: 'Unchanged Name Co',
        contactPerson: 'Person',
        contactEmail: 'person@unchanged.com',
        contactPhone: '+919876543215',
        address: 'Old Address',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const updated = await service.updateCompanyDetails(created.company.id, {
        companyName: 'Unchanged Name Co',
        address: 'Updated Address Only',
      });

      expect(updated.address).toBe('Updated Address Only');
    });

    it('throws NotFoundError when updating details for non-existent company', async () => {
      await expect(
        service.updateCompanyDetails(randomUUID(), { companyName: 'Ghost Co' })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateCompanySplits (US-016 / US-ADM-12)', () => {
    it('successfully updates commission splits summing exactly to 100.00', async () => {
      const created = await service.createCompany({
        companyName: 'Split Test Co',
        contactPerson: 'Manager',
        contactEmail: 'manager@split.com',
        contactPhone: '+919876543216',
        address: 'Split Address',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const updated = await service.updateCompanySplits(created.company.id, {
        driverSplitPercent: 85,
        companySplitPercent: 15,
      });

      expect(updated.driverSplitPercent).toBe(85);
      expect(updated.companySplitPercent).toBe(15);
    });

    it('throws BadRequestError when splits do not sum to 100', async () => {
      const created = await service.createCompany({
        companyName: 'Invalid Split Co',
        contactPerson: 'Manager',
        contactEmail: 'invalid@split.com',
        contactPhone: '+919876543217',
        address: 'Split Address',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      await expect(
        service.updateCompanySplits(created.company.id, {
          driverSplitPercent: 60,
          companySplitPercent: 30, // 90%
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('throws NotFoundError when company does not exist', async () => {
      await expect(
        service.updateCompanySplits(randomUUID(), {
          driverSplitPercent: 80,
          companySplitPercent: 20,
        })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('listCompanies', () => {
    it('returns paginated companies with default pagination metadata', async () => {
      for (let i = 1; i <= 15; i++) {
        await repo.create({
          companyName: `Batch Company ${i}`,
          contactPerson: `Contact ${i}`,
          contactEmail: `batch${i}@test.com`,
          contactPhone: `+9198765432${i < 10 ? '0' + i : i}`,
          address: `Address ${i}`,
          notes: null,
          passwordHash: 'dummy-hashed-password',
          driverSplitPercent: 70,
          companySplitPercent: 30,
          isActive: false,
        });
      }

      const page1 = await service.listCompanies({ page: 1, limit: 10 });
      expect(page1.items).toHaveLength(10);
      expect(page1.pagination.page).toBe(1);
      expect(page1.pagination.limit).toBe(10);
      expect(page1.pagination.total).toBe(15);
      expect(page1.pagination.totalPages).toBe(2);

      const page2 = await service.listCompanies({ page: 2, limit: 10 });
      expect(page2.items).toHaveLength(5);
      expect(page2.pagination.page).toBe(2);
    });

    it('filters companies by isActive status', async () => {
      const c1 = await service.createCompany({
        companyName: 'Active Alpha',
        contactPerson: 'C1',
        contactEmail: 'c1@filter.com',
        contactPhone: '+919876540001',
        address: 'A1',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });
      await service.updateCompanyStatus(c1.company.id, { isActive: true });

      await service.createCompany({
        companyName: 'Inactive Beta',
        contactPerson: 'C2',
        contactEmail: 'c2@filter.com',
        contactPhone: '+919876540002',
        address: 'A2',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const activeOnly = await service.listCompanies({ isActive: true });
      expect(activeOnly.items.every((c) => c.isActive === true)).toBe(true);

      const inactiveOnly = await service.listCompanies({ isActive: false });
      expect(inactiveOnly.items.every((c) => c.isActive === false)).toBe(true);

      const pendingOnly = await service.listCompanies({ status: 'PENDING' });
      expect(pendingOnly.items.every((c) => !c.isActive && !c.isSuspended)).toBe(true);

      await service.updateCompanyStatus(c1.company.id, { isSuspended: true, reason: 'Overdue' });
      const suspendedOnly = await service.listCompanies({ status: 'SUSPENDED' });
      expect(suspendedOnly.items.some((c) => c.id === c1.company.id && c.isSuspended)).toBe(true);
    });

    it('filters companies by search query', async () => {
      await service.createCompany({
        companyName: 'Malabar Express Logistics',
        contactPerson: 'Mammootty',
        contactEmail: 'malabar@express.com',
        contactPhone: '+919876540003',
        address: 'Calicut, Kerala',
        driverSplitPercent: 80,
        companySplitPercent: 20,
      });

      const searchResult = await service.listCompanies({ search: 'Malabar' });
      expect(searchResult.items.length).toBeGreaterThanOrEqual(1);
      expect(searchResult.items.some((c) => c.companyName === 'Malabar Express Logistics')).toBe(true);
    });
  });

  describe('company credit', () => {
    const baseDto: CreateCompanyDto = {
      companyName: 'Credit Co',
      contactPerson: 'Anu',
      contactEmail: 'credit@co.com',
      contactPhone: '+919876540077',
      address: 'Kochi, Kerala',
      driverSplitPercent: 70,
      companySplitPercent: 30,
    };

    it('creates company with the given credit limit and actor', async () => {
      const res = await service.createCompany({ ...baseDto, creditLimit: 100000 }, 'admin-1');
      expect(repo.lastCreateInput?.creditLimit).toBe(100000);
      expect(repo.lastCreateInput?.createdByAdminId).toBe('admin-1');
      expect(res.company.credit).toEqual({
        creditLimit: 100000,
        usedCredit: 0,
        reservedCredit: 0,
        availableCredit: 100000,
        isCreditExceeded: false,
      });
    });

    it('defaults split percents to 70/30 when omitted', async () => {
      const { driverSplitPercent: _d, companySplitPercent: _c, ...withoutSplits } = baseDto;
      const res = await service.createCompany(withoutSplits);
      expect(res.company.driverSplitPercent).toBe(70);
      expect(res.company.companySplitPercent).toBe(30);
    });

    it('defaults credit limit to zero when omitted', async () => {
      const res = await service.createCompany(baseDto);
      expect(repo.lastCreateInput?.creditLimit).toBe(0);
      expect(res.company.credit.creditLimit).toBe(0);
    });

    it('returns credit status and 404s for unknown company', async () => {
      const res = await service.createCompany({ ...baseDto, creditLimit: 5000 });
      const credit = await service.getCompanyCreditStatus(res.company.id);
      expect(credit.availableCredit).toBe(5000);
      await expect(service.getCompanyCreditStatus(randomUUID())).rejects.toThrow(NotFoundError);
    });

    it('restores used credit on adjustment and logs ledger entry', async () => {
      const res = await service.createCompany({ ...baseDto, creditLimit: 10000 });
      const id = res.company.id;
      const existing = repo.companies.get(id)!;
      repo.companies.set(
        id,
        new CompanyEntity({
          ...(existing as any),
          credit: { creditLimit: 10000, usedCredit: 6000, reservedCredit: 1000, availableCredit: 3000, isCreditExceeded: false },
        })
      );

      const credit = await service.applyCompanyCreditAdjustment(
        id,
        { type: 'PARTIAL_PAYMENT', amount: 2500, reason: 'Bank transfer', referenceId: 'UTR1' },
        'admin-9'
      );
      expect(credit.usedCredit).toBe(3500);
      expect(credit.availableCredit).toBe(5500);

      const history = await service.listCompanyCreditHistory(id, { page: 1, limit: 10 });
      expect(history.pagination.total).toBe(1);
      expect(history.items[0]).toMatchObject({
        type: 'PARTIAL_PAYMENT',
        amount: 2500,
        previousUsed: 6000,
        newUsed: 3500,
        referenceId: 'UTR1',
        createdById: 'admin-9',
      });
    });

    it('filters credit history by type and paginates', async () => {
      const res = await service.createCompany({ ...baseDto, creditLimit: 1000 });
      const id = res.company.id;
      await service.applyCompanyCreditAdjustment(id, { type: 'CREDIT_NOTE', amount: 10, reason: 'note one' });
      await service.applyCompanyCreditAdjustment(id, { type: 'REFUND', amount: 20, reason: 'refund one' });
      const refunds = await service.listCompanyCreditHistory(id, { type: 'REFUND' });
      expect(refunds.items).toHaveLength(1);
      expect(refunds.items[0].type).toBe('REFUND');
      const paged = await service.listCompanyCreditHistory(id, { page: 2, limit: 1 });
      expect(paged.items).toHaveLength(1);
      expect(paged.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
    });

    it('404s adjustment and history for unknown company without touching ledger', async () => {
      const ghost = randomUUID();
      await expect(
        service.applyCompanyCreditAdjustment(ghost, { type: 'REFUND', amount: 5, reason: 'nope' })
      ).rejects.toThrow(NotFoundError);
      await expect(service.listCompanyCreditHistory(ghost, {})).rejects.toThrow(NotFoundError);
      expect(repo.ledger).toHaveLength(0);
    });
  });

  describe('company custom price chart', () => {
    const baseDto: CreateCompanyDto = {
      companyName: 'Chart Co',
      contactPerson: 'Dev',
      contactEmail: 'chart@co.com',
      contactPhone: '+919876540099',
      address: 'Kochi, Kerala',
    };

    it('creates company with custom clientPriceChart and returns priceChart summary', async () => {
      const res = await service.createCompany({
        ...baseDto,
        clientPriceChart: {
          name: 'VIP Tier Chart',
          bands: [
            { minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 18, baseFare: 250 },
            { minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 14, baseFare: 350 },
          ],
        },
      });
      expect(res.company.priceChart).toMatchObject({
        name: 'VIP Tier Chart',
        bands: [
          expect.objectContaining({ minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 18, baseFare: 250 }),
          expect.objectContaining({ minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 14, baseFare: 350 }),
        ],
      });
    });

    it('returns priceChart as null when omitted', async () => {
      const res = await service.createCompany(baseDto);
      expect(res.company.priceChart).toBeNull();
    });
  });

  describe('company regions', () => {
    const baseDto: CreateCompanyDto = {
      companyName: 'Region Co',
      contactPerson: 'Meera',
      contactEmail: 'region@co.com',
      contactPhone: '+919876540088',
      address: 'Kochi, Kerala',
      driverSplitPercent: 70,
      companySplitPercent: 30,
    };

    it('creates company with deduplicated active regionIds', async () => {
      const r1 = '11111111-1111-4111-8111-111111111111';
      const r2 = '22222222-2222-4222-8222-222222222222';
      const res = await service.createCompany({ ...baseDto, regionIds: [r1, r1, r2] });
      expect(repo.lastCreateInput?.regionIds).toEqual([r1, r2]);
      expect(res.company.regionIds).toEqual([r1, r2]);
      expect(res.company.regions.map((r) => r.code)).toEqual(['COK', 'BLR']);
    });

    it('rejects unknown or inactive regionIds on create and update', async () => {
      const badRegion = '99999999-9999-4999-8999-999999999999';
      await expect(service.createCompany({ ...baseDto, regionIds: [badRegion] })).rejects.toThrow(BadRequestError);

      const created = await service.createCompany(baseDto);
      await expect(
        service.updateCompanyDetails(created.company.id, { regionIds: [badRegion] })
      ).rejects.toThrow(BadRequestError);
    });

    it('updates regions and filters listCompanies by regionId', async () => {
      const r1 = '11111111-1111-4111-8111-111111111111';
      const r2 = '22222222-2222-4222-8222-222222222222';
      const created = await service.createCompany({ ...baseDto, regionIds: [r1] });
      const updated = await service.updateCompanyDetails(created.company.id, { regionIds: [r2] });
      expect(updated.regionIds).toEqual([r2]);

      const match = await service.listCompanies({ regionId: r2 });
      const none = await service.listCompanies({ regionId: r1 });
      expect(match.items.some((c) => c.id === created.company.id)).toBe(true);
      expect(none.items.some((c) => c.id === created.company.id)).toBe(false);
    });
  });

  describe('CompanyEntity domain validation helpers', () => {
    it('validates splits that sum to 100.00 accurately', () => {
      expect(CompanyEntity.validateSplitPercentages(70, 30)).toBe(true);
      expect(CompanyEntity.validateSplitPercentages(100, 0)).toBe(true);
      expect(CompanyEntity.validateSplitPercentages(0, 100)).toBe(true);
      expect(CompanyEntity.validateSplitPercentages(65.5, 34.5)).toBe(true);

      expect(CompanyEntity.validateSplitPercentages(50, 40)).toBe(false);
      expect(CompanyEntity.validateSplitPercentages(-10, 110)).toBe(false);
      expect(CompanyEntity.validateSplitPercentages(110, -10)).toBe(false);
      expect(CompanyEntity.validateSplitPercentages(NaN, 50)).toBe(false);
    });
  });
});
