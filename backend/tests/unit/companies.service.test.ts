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
  CreateCompanyRepoInput,
  CreateCompanyDto,
} from '../../src/modules/companies/index.js';
import { IEmailService, SendCompanyWelcomeEmailInput, SendEmailResult } from '../../src/shared/services/email/email.types.js';
import { DuplicateError, NotFoundError } from '../../src/shared/errors/app.error.js';

class InMemoryCompaniesRepository implements ICompaniesRepository {
  public companies = new Map<string, CompanyEntity>();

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

  public async existsByEmail(email: string): Promise<boolean> {
    return (await this.findByEmail(email)) !== null;
  }

  public async create(data: CreateCompanyRepoInput): Promise<CompanyEntity> {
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
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    this.companies.set(id, entity);
    return entity;
  }
}

class MockEmailService implements IEmailService {
  public dispatchedEmails: SendCompanyWelcomeEmailInput[] = [];
  public shouldFail = false;
  public shouldThrow = false;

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
});
