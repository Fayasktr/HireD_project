/**
 * ==============================================================================
 * Companies Repository: Abstract Contracts & Prisma Implementation
 * File: companies.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates database operations using Prisma ORM
 * ==============================================================================
 */

import { PrismaClient, Prisma, Company as PrismaCompany } from '@prisma/client';
import { BasePrismaRepository } from '../../../shared/database/base.repository.js';
import { DuplicateError } from '../../../shared/errors/app.error.js';
import {
  CompanyEntity,
  CompanyProps,
  CreateCompanyRepoInput,
  FindCompaniesQueryOptions,
  ICompaniesRepository,
} from '../types/companies.types.js';

export class PrismaCompaniesRepository
  extends BasePrismaRepository<CompanyEntity, string>
  implements ICompaniesRepository
{
  constructor(prisma: PrismaClient) {
    super(prisma, 'Company');
  }

  protected toDomain(raw: PrismaCompany): CompanyEntity {
    return new CompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.contactEmail,
      contactPhone: raw.contactPhone,
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.passwordHash,
      driverSplitPercent: Number(raw.driverSplitPercent),
      companySplitPercent: Number(raw.companySplitPercent),
      isActive: raw.isActive,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  public async findById(id: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findUnique({
        where: { id },
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async findByEmail(email: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findUnique({
        where: { contactEmail: email.toLowerCase().trim() },
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, email);
    }
  }

  public async findByPhone(phone: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findFirst({
        where: { contactPhone: phone.trim() },
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, phone);
    }
  }

  public async findByName(companyName: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findFirst({
        where: { companyName: { equals: companyName.trim(), mode: 'insensitive' } },
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, companyName);
    }
  }

  public async findAll(filter?: Record<string, unknown>): Promise<CompanyEntity[]> {
    try {
      const records = await this.prisma.company.findMany({
        where: filter as any,
        orderBy: { createdAt: 'desc' },
      });
      return records.map((r) => this.toDomain(r));
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findAndCountAll(
    options: FindCompaniesQueryOptions
  ): Promise<{ items: CompanyEntity[]; total: number }> {
    try {
      const where: Prisma.CompanyWhereInput = {};
      if (options.isActive !== undefined) {
        where.isActive = options.isActive;
      }
      if (options.search && options.search.trim().length > 0) {
        const term = options.search.trim();
        where.OR = [
          { companyName: { contains: term, mode: 'insensitive' } },
          { contactPerson: { contains: term, mode: 'insensitive' } },
          { contactEmail: { contains: term, mode: 'insensitive' } },
          { contactPhone: { contains: term, mode: 'insensitive' } },
        ];
      }

      const [records, total] = await this.prisma.$transaction([
        this.prisma.company.findMany({
          where,
          skip: options.skip,
          take: options.take,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.company.count({ where }),
      ]);

      return {
        items: records.map((r) => this.toDomain(r)),
        total,
      };
    } catch (error) {
      this.handleError(error);
    }
  }

  public async existsByEmail(email: string): Promise<boolean> {
    try {
      const count = await this.prisma.company.count({
        where: { contactEmail: email.toLowerCase().trim() },
      });
      return count > 0;
    } catch (error) {
      this.handleError(error, email);
    }
  }

  public async create(data: CreateCompanyRepoInput): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.create({
        data: {
          companyName: data.companyName.trim(),
          contactPerson: data.contactPerson.trim(),
          contactEmail: data.contactEmail.toLowerCase().trim(),
          contactPhone: data.contactPhone.trim(),
          address: data.address.trim(),
          notes: data.notes ? data.notes.trim() : null,
          passwordHash: data.passwordHash,
          driverSplitPercent: data.driverSplitPercent,
          companySplitPercent: data.companySplitPercent,
          isActive: data.isActive,
        },
      });
      return this.toDomain(record);
    } catch (error) {
      this.throwContactDuplicateError(error);
      this.handleError(error, data.contactEmail);
    }
  }

  public async update(
    id: string,
    item: Partial<CompanyProps> | Partial<CompanyEntity>
  ): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: {
          companyName: item.companyName !== undefined ? item.companyName.trim() : undefined,
          contactPerson: item.contactPerson !== undefined ? item.contactPerson.trim() : undefined,
          contactEmail: item.contactEmail !== undefined ? item.contactEmail.toLowerCase().trim() : undefined,
          contactPhone: item.contactPhone !== undefined ? item.contactPhone.trim() : undefined,
          address: item.address !== undefined ? item.address.trim() : undefined,
          notes: item.notes !== undefined ? (item.notes ? item.notes.trim() : null) : undefined,
          driverSplitPercent: item.driverSplitPercent !== undefined ? item.driverSplitPercent : undefined,
          companySplitPercent: item.companySplitPercent !== undefined ? item.companySplitPercent : undefined,
          isActive: item.isActive !== undefined ? item.isActive : undefined,
        },
      });
      return this.toDomain(record);
    } catch (error) {
      this.throwContactDuplicateError(error);
      this.handleError(error, id);
    }
  }

  private throwContactDuplicateError(error: unknown): void {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return;
    }

    const target = String(error.meta?.target);
    if (target.includes('contact_phone')) {
      throw new DuplicateError(
        'Company',
        'contactPhone',
        'unique constraint violated',
        'A company with this phone number already exists.'
      );
    }

    if (target.includes('contact_email')) {
      throw new DuplicateError(
        'Company',
        'contactEmail',
        'unique constraint violated',
        'A company with this email address already exists.'
      );
    }
  }

  public async updateStatus(id: string, isActive: boolean): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: { isActive },
      });
      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async updateSplits(
    id: string,
    driverSplitPercent: number,
    companySplitPercent: number
  ): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: {
          driverSplitPercent,
          companySplitPercent,
        },
      });
      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.company.delete({ where: { id } });
      return true;
    } catch (error) {
      try {
        this.handleError(error, id);
      } catch {
        return false;
      }
    }
  }

  public async exists(id: string): Promise<boolean> {
    try {
      const count = await this.prisma.company.count({ where: { id } });
      return count > 0;
    } catch (error) {
      this.handleError(error, id);
    }
  }
}
