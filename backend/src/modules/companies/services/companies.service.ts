/**
 * ==============================================================================
 * Companies Service: Domain Business Logic & Security Invariants (S in MVCS)
 * File: companies.service.ts (Full Dot Notation per agent.md)
 * Strict Dependency Inversion: Depends on ICompaniesRepository and IEmailService
 * ==============================================================================
 */

import crypto from 'node:crypto';
import argon2 from 'argon2';
import { logger } from '../../../shared/utils/logger.util.js';
import { DuplicateError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IEmailService } from '../../../shared/services/email/email.types.js';
import { brevoEmailService } from '../../../shared/services/email/brevo.email.service.js';
import {
  ICompaniesService,
  ICompaniesRepository,
  CreateCompanyDto,
  CreateCompanyResult,
  CompanyEntity,
} from '../types/companies.types.js';

export class CompaniesService implements ICompaniesService {
  constructor(
    private readonly companiesRepository: ICompaniesRepository,
    private readonly emailService: IEmailService = brevoEmailService
  ) {}

  /**
   * Generates a temporary default password for newly registered corporate companies
   * Format: <cleanName>@<4Digits> where 4Digits is from crypto.randomInt(1000, 10000)
   */
  public generateCompanyPassword(companyName: string): string {
    const cleanName = companyName.replace(/[^a-zA-Z0-9]/g, '') || 'Company';
    const fourDigits = crypto.randomInt(1000, 10000);
    return `${cleanName}@${fourDigits}`;
  }

  /**
   * Registers a new B2B company, generates initial credentials, hashes using Argon2id,
   * creates account in inactive status (isActive: false), and dispatches welcome email via Brevo.
   */
  public async createCompany(dto: CreateCompanyDto): Promise<CreateCompanyResult> {
    // 1. Guard against duplicate contact email
    const existing = await this.companiesRepository.findByEmail(dto.contactEmail);
    if (existing) {
      throw new DuplicateError('Company', 'contactEmail', dto.contactEmail);
    }

    // 2. Generate temporary password and hash using Argon2id
    const generatedPassword = this.generateCompanyPassword(dto.companyName);
    const passwordHash = await argon2.hash(generatedPassword, {
      type: argon2.argon2id,
    });

    // 3. Persist company entity with isActive = false enforced
    const company = await this.companiesRepository.create({
      companyName: dto.companyName,
      contactPerson: dto.contactPerson,
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
      address: dto.address,
      notes: dto.notes ?? null,
      passwordHash,
      driverSplitPercent: dto.driverSplitPercent,
      companySplitPercent: dto.companySplitPercent,
      isActive: false, // Invariant: must be false on initial creation
    });

    logger.info(
      {
        companyId: company.id,
        companyName: company.companyName,
        contactEmail: company.contactEmail,
      },
      'Company entity successfully persisted'
    );

    // 4. Send welcome email with credentials via Brevo
    let emailDispatched = false;
    try {
      const emailResult = await this.emailService.sendCompanyWelcomeEmail({
        toEmail: company.contactEmail,
        toName: company.contactPerson,
        companyName: company.companyName,
        password: generatedPassword,
        driverSplitPercent: company.driverSplitPercent,
        companySplitPercent: company.companySplitPercent,
      });

      emailDispatched = emailResult.success;
      if (!emailResult.success) {
        logger.warn(
          {
            companyId: company.id,
            error: emailResult.error,
          },
          'Company registered, but Brevo welcome email failed to dispatch'
        );
      }
    } catch (err: unknown) {
      logger.warn(
        {
          companyId: company.id,
          err,
        },
        'Company registered, but an error occurred during welcome email dispatch'
      );
      emailDispatched = false;
    }

    return {
      company: company.toJSON(),
      emailDispatched,
      generatedPassword,
    };
  }

  /**
   * Retrieves company by primary UUID identifier
   */
  public async getCompanyById(id: string): Promise<CompanyEntity> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundError('Company', id);
    }
    return company;
  }
}
