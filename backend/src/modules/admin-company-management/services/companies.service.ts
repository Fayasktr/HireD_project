/**
 * ==============================================================================
 * Companies Service: Domain Business Logic & Security Invariants (S in MVCS)
 * File: companies.service.ts (Full Dot Notation per agent.md)
 * Strict Dependency Inversion: Depends on ICompaniesRepository and IEmailService
 * ==============================================================================
 */

import crypto from 'node:crypto';
import { logger } from '../../../shared/utils/logger.util.js';
import { DuplicateError, NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import { IEmailService, emailUtil } from '../../../shared/utils/email.util.js';
import { CompanyCreditSummary } from '@shared/credit/revolving-credit.helper.js';
import { IPasswordHasher, argon2PasswordHasher } from '../../../shared/security/index.js';
import {
  ICompaniesService,
  ICompaniesRepository,
  CreateCompanyDto,
  CreateCompanyResult,
  CompanyEntity,
  CompanyPublicDto,
  CompanyDirectoryItemDto,
  UpdateCompanyStatusDto,
  UpdateCompanyDetailsDto,
  UpdateCompanySplitsDto,
  ListCompaniesQueryDto,
  PaginatedResult,
  CompanyCreditAdjustmentDto,
  CompanyCreditHistoryQueryDto,
  CompanyCreditLedgerEntryDto,
} from '../types/companies.types.js';

export class CompaniesService implements ICompaniesService {
  constructor(
    private readonly companiesRepository: ICompaniesRepository,
    private readonly emailService: IEmailService = emailUtil,
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher,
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
  private async resolveValidatedRegionIds(regionIds?: string[]): Promise<string[] | undefined> {
    if (regionIds === undefined) return undefined;
    const unique = Array.from(new Set(regionIds));
    if (unique.length === 0) return [];
    const activeIds = await this.companiesRepository.findActiveRegionIds(unique);
    if (activeIds.length !== unique.length) {
      throw new BadRequestError('One or more selected regions are invalid or inactive');
    }
    return unique;
  }

  public async createCompany(dto: CreateCompanyDto, actorAdminId?: string): Promise<CreateCompanyResult> {
    // 1. Guard against duplicate contact details before generating credentials.
    const [existingByEmail, existingByPhone] = await Promise.all([
      this.companiesRepository.findByEmail(dto.contactEmail),
      this.companiesRepository.findByPhone(dto.contactPhone),
    ]);
    if (existingByEmail) {
      throw new DuplicateError(
        'Company',
        'contactEmail',
        dto.contactEmail,
        'A company with this email address already exists.'
      );
    }
    if (existingByPhone) {
      throw new DuplicateError(
        'Company',
        'contactPhone',
        dto.contactPhone.trim(),
        'A company with this phone number already exists.'
      );
    }

    const regionIds = (await this.resolveValidatedRegionIds(dto.regionIds)) ?? [];

    // 2. Generate temporary password and hash via injected IPasswordHasher
    const generatedPassword = this.generateCompanyPassword(dto.companyName);
    const passwordHash = await this.passwordHasher.hash(generatedPassword);

    // 3. Persist company entity with isActive = false enforced
    const company = await this.companiesRepository.create({
      companyName: dto.companyName,
      contactPerson: dto.contactPerson,
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
      address: dto.address,
      notes: dto.notes ?? null,
      passwordHash,
      driverSplitPercent: dto.driverSplitPercent ?? 70,
      companySplitPercent: dto.companySplitPercent ?? 30,
      isActive: false, // Invariant: must be false on initial creation
      isSuspended: false,
      creditLimit: dto.creditLimit ?? 0,
      regionIds,
      clientPriceChart: dto.clientPriceChart,
      createdByAdminId: actorAdminId,
    });

    logger.info(
      {
        companyId: company.id,
        companyName: company.companyName,
        contactEmail: company.contactEmail,
        creditLimit: company.credit.creditLimit,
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

  /**
   * Updates company active status (Point A: US-014)
   */
  public async updateCompanyStatus(id: string, dto: UpdateCompanyStatusDto): Promise<CompanyPublicDto> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundError('Company', id);
    }

    // resolve suspension and active state
    let nextIsActive: boolean;
    let nextIsSuspended: boolean;
    if (dto.isSuspended !== undefined) {
      nextIsSuspended = dto.isSuspended;
      nextIsActive = dto.isSuspended
        ? false
        : dto.isActive !== undefined
          ? dto.isActive
          : !company.mustChangePassword;
    } else if (dto.status !== undefined) {
      if (dto.status === 'SUSPENDED') {
        nextIsSuspended = true;
        nextIsActive = false;
      } else {
        nextIsSuspended = false;
        nextIsActive = dto.isActive !== undefined ? dto.isActive : !company.mustChangePassword;
      }
    } else {
      nextIsActive = Boolean(dto.isActive);
      nextIsSuspended = !nextIsActive;
    }

    const updated = await this.companiesRepository.updateStatus(id, nextIsActive, nextIsSuspended);

    logger.info(
      {
        companyId: id,
        previousStatus: company.isActive,
        newStatus: nextIsActive,
        previousSuspended: company.isSuspended,
        newSuspended: nextIsSuspended,
        reason: dto.reason,
      },
      'Company status updated successfully'
    );

    return updated.toJSON();
  }

  /**
   * Updates company profile details (Point B: US-013)
   */
  public async updateCompanyDetails(id: string, dto: UpdateCompanyDetailsDto): Promise<CompanyPublicDto> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundError('Company', id);
    }

    if (dto.companyName && dto.companyName.trim().toLowerCase() !== company.companyName.toLowerCase()) {
      const existing = await this.companiesRepository.findByName(dto.companyName.trim());
      if (existing && existing.id !== id) {
        throw new DuplicateError('Company', 'companyName', dto.companyName.trim());
      }
    }

    if (dto.contactPhone && dto.contactPhone.trim() !== company.contactPhone) {
      const existing = await this.companiesRepository.findByPhone(dto.contactPhone);
      if (existing && existing.id !== id) {
        throw new DuplicateError(
          'Company',
          'contactPhone',
          dto.contactPhone.trim(),
          'A company with this phone number already exists.'
        );
      }
    }

    const regionIds = await this.resolveValidatedRegionIds(dto.regionIds);
    const updated = await this.companiesRepository.update(id, {
      ...dto,
      ...(regionIds !== undefined ? { regionIds } : {}),
    });

    logger.info(
      {
        companyId: id,
        updatedFields: Object.keys(dto),
      },
      'Company details updated successfully'
    );

    return updated.toJSON();
  }

  /**
   * Updates company commission split percentages (Point C: US-016 / US-ADM-12)
   */
  public async updateCompanySplits(id: string, dto: UpdateCompanySplitsDto): Promise<CompanyPublicDto> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundError('Company', id);
    }

    if (!CompanyEntity.validateSplitPercentages(dto.driverSplitPercent, dto.companySplitPercent)) {
      throw new BadRequestError('The sum of driverSplitPercent and companySplitPercent must equal 100.00');
    }

    const updated = await this.companiesRepository.updateSplits(
      id,
      dto.driverSplitPercent,
      dto.companySplitPercent
    );

    logger.info(
      {
        companyId: id,
        driverSplitPercent: dto.driverSplitPercent,
        companySplitPercent: dto.companySplitPercent,
      },
      'Company commission splits updated successfully'
    );

    return updated.toJSON();
  }

  /**
   * Lists companies with pagination and optional filtering by isActive and search term
   */
  public async getCompanyDetails(id: string): Promise<CompanyDirectoryItemDto> {
    const company = await this.companiesRepository.findDetailsById(id);
    if (!company) throw new NotFoundError('Company', id);
    return company;
  }

  public async listCompanies(query: ListCompaniesQueryDto): Promise<PaginatedResult<CompanyPublicDto>> {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(Number(query.limit), 100) : 10;
    const [{ items, total }, summary] = await Promise.all([
      this.companiesRepository.findAndCountAll({
        skip: (page - 1) * limit,
        take: limit,
        search: query.search,
        isActive: query.isActive,
        isSuspended: query.isSuspended,
        status: query.status,
        regionId: query.regionId,
        ...(query.regionIds ? { regionIds: query.regionIds } : {}),
      }),
      this.companiesRepository.countStatusSummary?.(query.regionIds),
    ]);
    return {
      items: items.map((company) => company.toJSON()),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 },
      ...(summary ? { summary } : {}),
    };
  }

  public async getCompanyCreditStatus(id: string): Promise<CompanyCreditSummary> {
    const company = await this.getCompanyById(id);
    return company.credit;
  }

  public async applyCompanyCreditAdjustment(
    id: string,
    dto: CompanyCreditAdjustmentDto,
    actorAdminId?: string
  ): Promise<CompanyCreditSummary> {
    await this.getCompanyById(id);
    const credit = await this.companiesRepository.applyCreditAdjustment(id, dto, actorAdminId);
    logger.info(
      { companyId: id, type: dto.type, amount: dto.amount, referenceId: dto.referenceId, actorAdminId },
      'Company credit adjustment applied'
    );
    return credit;
  }

  public async listCompanyCreditHistory(
    id: string,
    query: CompanyCreditHistoryQueryDto
  ): Promise<PaginatedResult<CompanyCreditLedgerEntryDto>> {
    await this.getCompanyById(id);
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(Number(query.limit), 100) : 20;
    const { items, total } = await this.companiesRepository.findCreditHistory(id, {
      skip: (page - 1) * limit,
      take: limit,
      type: query.type,
    });
    return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 0 } };
  }
}
